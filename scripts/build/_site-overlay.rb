# frozen_string_literal: true

require "json"
require "zlib"
require "digest"

module PackedPreviewOverlay
  attr_reader :preview_pages

  def write
    return super unless Jekyll::VERSION == "3.10.0"
    hooks = Jekyll::Hooks.instance_variable_get(:@registry)
    return super if hooks.values.any? { |events| Array(events[:post_write]).any? }
    path = File.join(File.dirname(dest), "pages.deflate")
    @preview_pages = {}
    File.open(path, "wbx") { |pack| write_overlay(pack) }
  end
end

module PackedReleaseOverlay
  attr_writer :release_pack_path

  def write
    path = @release_pack_path
    raise "Release pack must be outside the build destination" if path.start_with?(dest + "/")
    File.open(path, "wbx") do |pack|
      hooks = Jekyll::Hooks.instance_variable_get(:@registry)
      if Jekyll::VERSION == "3.10.0" && hooks.values.none? { |events| Array(events[:post_write]).any? }
        write_overlay(pack, release: true)
      else
        super
        File.open(File.join(dest, ".release-pack.json"), "wx") do |index|
          index.write(JSON.generate("sha256" => Digest::SHA256.hexdigest(""), "pages" => {}))
        end
      end
    end
  end
end

module SiteOverlay
  def process
    abort "Overlay builds require an empty destination" if File.directory?(dest) && !Dir.empty?(dest)
    super
  end

  def write
    write_overlay(nil)
  end

  private

  def write_overlay(pack, release: false)
    FileUtils.mkdir_p(dest)
    routes = {}
    packed = {}
    checksum = Digest::SHA256.new if release
    root = source + "/"
    output = dest + "/"
    each_site_file do |item|
      target = item.destination(dest)
      raise "Unexpected site destination: #{target}" unless target.start_with?(output)
      route = target.delete_prefix(output)
      raise "Reserved release build path: #{route}" if release && route == ".release-pack.json"
      input = item.instance_of?(Jekyll::StaticFile) ? item.path : nil
      packed.delete(route)
      @preview_pages&.delete(route)
      if input && input.start_with?(root)
        routes[route] = input.delete_prefix(root)
      else
        routes.delete(route)
        if pack && (!release || route.end_with?(".html")) && item.method(:write).owner == Jekyll::Convertible && item.output.is_a?(String)
          data = release ? item.output : Zlib::Deflate.deflate(item.output, Zlib::BEST_SPEED)
          packed[route] = [pack.pos, data.bytesize]
          @preview_pages[route] = item if @preview_pages && item.instance_of?(Jekyll::Page) && item.extname == ".html"
          pack.write(data)
          checksum.update(data) if release
        else
          item.write(dest)
        end
      end
    end
    regenerator.write_metadata
    Jekyll::Hooks.trigger :site, :post_write, self
    File.write(File.join(dest, ".static-routes.json"), JSON.generate(routes))
    if pack
      index = release ? File.join(dest, ".release-pack.json") : pack.path + ".json"
      contents = release ? { "sha256" => checksum.hexdigest, "pages" => packed } : packed
      File.write(index, JSON.generate(contents))
    end
  end
end
