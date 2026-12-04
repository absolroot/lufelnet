# frozen_string_literal: true

require "fileutils"
require "json"
require "tmpdir"
require "webrick"
require "zlib"
require "listen"
require "digest"
require_relative "_jekyll"
require_relative "_site-overlay"

Jekyll::PluginManager.require_from_bundler
Jekyll::Site.prepend(SiteOverlay)
Jekyll::Site.prepend(PackedPreviewOverlay)

# Inflate only requested routes. The normal file handler can then serve
# ranges, conditional requests and HEAD from the same immutable file.
class PreviewPack
  def initialize(path)
    @path = path
    @lock = Mutex.new
  end

  def materialize(entry)
    offset, length, extension = entry
    target = File.join(File.dirname(@path), offset.to_s + extension)
    @lock.synchronize do
      unless File.file?(target)
        data = File.binread(@path, length, offset)
        File.binwrite(target + ".tmp", Zlib::Inflate.inflate(data))
        File.rename(target + ".tmp", target)
      end
    end
    target
  end
end

class PreviewGeneration
  attr_reader :dir, :routes, :static, :pack

  def initialize(dir, root)
    @dir = dir
    dest = File.join(dir, "site")
    config = Jekyll.configuration("config" => %w[_config.yml _config.full-build.yml], "destination" => dest, "serving" => false)
    @site = Jekyll::Site.new(config)
    @site.process
    manifest = File.join(dest, ".static-routes.json")
    @routes = Dir.glob("**/*", File::FNM_DOTMATCH, base: dest).filter_map do |route|
      path = File.join(dest, route)
      [route, File.realpath(path)] if path != manifest && File.file?(path)
    end.to_h
    @static = JSON.parse(File.read(manifest))
    @static.each { |route, input| @routes[route] = File.join(root, input) }
    path = File.join(dir, "pages.deflate")
    @pack = PreviewPack.new(path)
    @editable = {}
    @inputs = {}
    if File.file?(path + ".json")
      packed = JSON.parse(File.read(path + ".json"))
      packed.each { |route, (offset, length)| @routes[route] = [offset, length, File.extname(route)] }
      @site.preview_pages.each do |route, page|
        source = File.join(root, page.relative_path)
        next unless page.relative_path.start_with?("pages/", "apps/") || !page.relative_path.include?("/")
        next unless File.file?(source) && File.realpath(source) == source
        @editable[source] = [page, route]
        @inputs[route] = [source, Digest::SHA256.file(source).digest]
      end
    end
  rescue StandardError
    Jekyll.sites.delete(@site)
    raise
  end

  def changed_input(route)
    source, digest = @inputs[route]
    return unless source
    source unless File.file?(source) && File.realpath(source) == source && Digest::SHA256.file(source).digest == digest
  end

  def invalidate_templates(layouts_changed)
    @site.build_partials.clear
    @site.build_include_paths.clear
    if layouts_changed
      @site.layouts = Jekyll::LayoutReader.new(@site).read
      @site.liquid_renderer.build_layouts.clear
    end
    @pending_templates = @routes.keys.to_set.subtract(@static.keys)
  end

  def refresh_templates(route)
    return true unless @pending_templates&.include?(route)
    source = @inputs.dig(route, 0)
    return false unless source && refresh_body(source)
    @pending_templates.delete(route)
    true
  end

  def retire
    Jekyll.sites.delete(@site)
    FileUtils.remove_entry(@dir)
  rescue Errno::EACCES, Errno::ENOTEMPTY
    # Windows may still have an active response stream from this generation.
    # The preview's enclosing temporary directory is cleaned on shutdown.
  end

  def refresh_body(source)
    page, route = @editable[source]
    return unless page && File.file?(source) && File.realpath(source) == source && Jekyll::Utils.has_yaml_header?(source)
    digest = Digest::SHA256.file(source).digest
    relative = page.relative_path
    dir = File.dirname(relative)
    fresh = Jekyll::Page.new(@site, @site.source, dir == "." ? "" : dir, File.basename(relative))
    return unless fresh.data == page.data && fresh.url == page.url
    index = @site.pages.index { |entry| entry.equal?(page) }
    return unless index
    @site.time = Time.now unless @site.config["time"]
    @site.pages[index] = fresh
    fresh.output = Jekyll::Renderer.new(@site, fresh).run
    fresh.trigger_hooks(:post_render)
    target = File.join(@dir, Digest::SHA256.hexdigest(fresh.output) + ".html")
    File.binwrite(target, fresh.output) unless File.exist?(target)
    @routes[route] = target
    @editable[source] = [fresh, route]
    @inputs[route] = [source, digest]
    route
  rescue StandardError
    @site.pages[index] = page if index
    raise
  end
end

class LivePreview
  def initialize(root, temp)
    @root, @temp = root, temp
    @mutex = Mutex.new
    @changed = []
    @events = Mutex.new
    ignored = %r{\A(?:_site|node_modules|vendor|\.(?:git|tmp|cache|codex-temp|reference|seo-cache|jekyll-cache))(?:/|$)}
    @listener = Listen.to(root, ignore: [ignored], latency: 0.1) do |modified, added, removed|
      @events.synchronize { @changed.concat(modified + added + removed) }
    end
    @listener.start
    rebuild(false)
  end

  def close
    @listener.stop
  end

  def rebuild(prepare)
    if prepare
      raise "Site preparation failed" unless system("node", File.join(__dir__, "_prepare-site.mjs"), chdir: @root)
    end
    dir = Dir.mktmpdir("generation-", @temp)
    templates = template_digests
    fresh = PreviewGeneration.new(dir, @root)
    old = @generation
    @generation = fresh
    @templates = templates
    @hot = nil
    old.retire if old
  end

  # Some file saves produce no notification on Windows. The two template
  # directories are small enough to verify on each rendered page request.
  def template_digests
    Dir.glob(File.join(@root, "{_includes,_layouts}", "**", "*.html")).to_h do |path|
      [path, File.file?(path) && File.realpath(path) == path ? Digest::SHA256.file(path).digest : nil]
    end
  end

  def update_sources(selected)
    changed = @events.synchronize { @changed.uniq.tap { @changed.clear } }
    if !@generation.static.key?(selected) || changed.any? { |path| @templates.key?(path) }
      templates = template_digests
      changed |= (@templates.keys | templates.keys).reject do |path|
        @templates.key?(path) == templates.key?(path) && @templates[path] == templates[path]
      end
    end
    input = @generation.changed_input(selected)
    changed |= [input] if input
    return if changed.empty?

    if templates && changed.all? { |path| @templates[path] && templates[path] }
      @generation.invalidate_templates(changed.any? { |path| path.start_with?(@root + "/_layouts/") })
      @templates = templates
      return
    end
    edited = @generation.refresh_body(changed.first) if changed.one?
    if edited && (!@hot || @hot == edited)
      @hot = edited
    else
      rebuild(true)
    end
  rescue StandardError
    @events.synchronize { @changed.concat(changed) }
    raise
  end

  def serve(request, response)
    @mutex.synchronize do
      route = request.path.delete_prefix("/").force_encoding(Encoding::UTF_8)
      update_sources(resolve(route))
      # Other rendered routes can depend on this page through Liquid or a
      # generator. Refresh all dependencies before serving one of them.
      selected = resolve(route)
      if (@hot && selected != @hot && !@generation.static.key?(selected)) || !@generation.refresh_templates(selected)
        rebuild(true)
        selected = resolve(route)
      end
      if !selected && @generation.routes.key?(route + "/index.html")
        response.set_redirect(WEBrick::HTTPStatus::MovedPermanently, request.path + "/" +
          (request.query_string ? "?" + request.query_string : ""))
      end
      path = @generation.routes[selected]
      path = @generation.pack.materialize(path) if path.is_a?(Array)
      raise WEBrick::HTTPStatus::NotFound unless path && File.file?(path) && File.realpath(path) == path
      yield path
    end
  end

  def resolve(route)
    routes = @generation.routes
    return route if routes.key?(route)
    return route + "index.html" if (route.empty? || route.end_with?("/")) && routes.key?(route + "index.html")
    route + ".html" if routes.key?(route + ".html")
  end
end

class PreviewFile < WEBrick::HTTPServlet::AbstractServlet
  def initialize(server, preview)
    super(server)
    @preview = preview
  end

  def do_GET(request, response)
    @preview.serve(request, response) do |path|
      WEBrick::HTTPServlet::DefaultFileHandler.new(@server, path).service(request, response)
    end
  end
end

root = File.realpath(Dir.pwd)
parent = File.join(root, "_site", "verification")
FileUtils.mkdir_p(parent)
Dir.mktmpdir("preview-", parent) do |temp|
  preview = LivePreview.new(root, temp)
  begin
    server = WEBrick::HTTPServer.new(BindAddress: "127.0.0.1", Port: Integer(ENV.fetch("PORT", "4000")))
    server.mount("/", PreviewFile, preview)
    trap("INT") { server.shutdown }
    trap("TERM") { server.shutdown }
    server.start
  ensure
    preview.close
  end
end
