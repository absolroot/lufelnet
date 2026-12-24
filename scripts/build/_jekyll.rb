# frozen_string_literal: true

# These caches last for one full build. Keep Jekyll's own reader, Liquid
# contexts, plugin hooks and output writer in charge of the generated site.
require "jekyll"

# Dir.entries has already returned individual filenames. Classify them while
# the reader is in that directory, after applying Jekyll's safe-mode filter.
module BuildDirectoryReader
  def read_directories(dir = "")
    base = site.in_source_dir(dir)
    return unless File.directory?(base)

    dirs, pages, static = [], [], []
    posts_present = false
    Dir.chdir(base) do
      names = Dir.entries(".")
      posts_present = names.any? { |name| name.casecmp?("_posts") || (site.show_drafts && name.casecmp?("_drafts")) }
      filter_entries(names, base).each do |name|
        if File.directory?(name)
          dirs << name
        elsif Jekyll::Utils.has_yaml_header?(name)
          pages << name
        else
          static << name
        end
      end
    end
    retrieve_posts(dir) if dir.empty? || posts_present || !site.config["collections_dir"].empty?
    retrieve_dirs(base, dir, dirs)
    retrieve_pages(dir, pages) unless pages.empty?
    unless static.empty?
      site.frontmatter_defaults.for_static_siblings(static.length) { retrieve_static_files(dir, static) }
    end
  end
end

module BuildEntryFilter
  def glob_include?(patterns, entry)
    return super if entry.end_with?("/") || patterns.any?(Regexp)

    @build_source ||= Pathutil.new(site.in_source_dir)
    @build_matchers ||= {}
    prefixes, globs = @build_matchers[patterns] ||= begin
      paths = patterns.map { |p| @build_source.join(p).to_path }
      [paths, paths.select { |p| p.match?(/[?*\[\\]/) }]
    end
    path = @build_source.join(entry).to_path
    path.start_with?(*prefixes) || globs.any? { |glob| File.fnmatch?(glob, path) }
  end

  def included?(entry)
    return super unless File.basename(entry) == entry
    glob_include?(site.include, entry)
  end
end

module BuildDefaults
  # Plain scope paths select all descendants. Siblings in a single directory
  # therefore match the same rules unless one of them is an exact scope path.
  # Keep this reuse inside StaticFileReader's synchronous construction loop.
  def for_static_siblings(count)
    return yield if count < 2 || !@site.config["collections_dir"].empty?
    sets = @site.config["defaults"]
    return yield unless sets.is_a?(Array) && sets.all? { |set| set.is_a?(Hash) && set["values"].is_a?(Hash) }
    scopes = sets.map { |set| set.fetch("scope", {}) }
    return yield unless scopes.all? { |scope| scope.is_a?(Hash) }
    paths = scopes.map { |scope| scope.fetch("path", "") }
    return yield unless paths.all? { |p| p.is_a?(String) && (p.empty? || p.match?(%r{\A[\w.-]+(?:/[\w.-]+)*\z})) }
    @static_scope_paths = paths.to_set
    yield
  ensure
    @static_scope_paths = @static_sibling_matches = nil
  end

  private

  def matching_sets(path, type)
    if @static_scope_paths && type.nil? && path.is_a?(String) && !path.match?(%r{(?:\A|/)\.\.?(?:/|\z)|//|\\}) &&
        !@static_scope_paths.include?(path.delete_prefix("/"))
      return @static_sibling_matches ||= super
    end
    @build_matches ||= {}
    @build_matches[[path, type]] ||= super
  end

  def applies_path?(scope, path)
    prefix = scope["path"]
    return super unless prefix.is_a?(String) && !prefix.empty? &&
      @site.config["collections_dir"].empty? && prefix.match?(%r{\A[\w.-]+(?:/[\w.-]+)*\z}) &&
      path.is_a?(String) && !path.match?(%r{(?:\A|/)\.\.?(?:/|\z)|//|\\})

    relative = path.delete_prefix("/")
    relative == prefix || relative.start_with?(prefix + "/")
  end
end

# The include source is an in-memory snapshot of the first successful,
# safe-mode lookup. Rendering still uses the current page's Liquid context.
module BuildIncludes
  def locate_include_file(context, file, safe)
    return super unless self.class == Jekyll::Tags::IncludeTag
    cache = context.registers[:site].build_include_paths
    cache[[file, safe]] ||= super
  end

  def load_cached_partial(path, context)
    return super unless self.class == Jekyll::Tags::IncludeTag
    context.registers[:site].build_partials[path] ||= super
  end
end

module BuildTemplates
  def build_partials
    @build_partials ||= {}
  end

  def build_include_paths
    @build_include_paths ||= {}
  end
end

# Reuse only the parsed layout tree. A fresh Template owns each page's
# assignments, registers and resource limits.
module BuildLayouts
  def parse(content)
    return super unless @filename.start_with?("_layouts/")

    cached = @renderer.build_layouts[@filename]
    if cached && cached.first == content
      @template = Liquid::Template.new
      @template.root = cached.last
      return self
    end
    super.tap do
      @renderer.build_layouts[@filename] = [content, @template.root] if @template.warnings.empty?
    end
  end

  def warnings
    super || []
  end
end

module BuildLayoutCache
  def build_layouts
    @build_layouts ||= {}
  end
end

module BuildStaticFiles
  COPY_UMASK = File.umask
  @verify_bytes = false

  class << self
    attr_accessor :verify_bytes
    alias verify_bytes? verify_bytes
  end

  def destination(dest)
    return super unless instance_of?(Jekyll::StaticFile)
    @build_destinations ||= {}
    @build_destinations[dest] ||= super
  end

  def write(dest)
    return super unless instance_of?(Jekyll::StaticFile)
    target = destination(dest)
    begin
      info = File.lstat(target)
    rescue Errno::ENOENT
      return super
    end
    # Skip unchanged static files by metadata by default; pass
    # --verify-static-bytes to force full byte-by-byte comparison.
    source = File.stat(path)
    if info.file? && info.nlink == 1 && info.mtime == Time.at(source.mtime.to_i) &&
        info.mode == (source.mode & ~COPY_UMASK) && info.size == source.size &&
        (!BuildStaticFiles.verify_bytes? || same_build_bytes?(target))
      return false
    end
    # Jekyll keys its process-wide mtime cache by source alone. A rendered
    # page can already occupy this path in a second destination or rebuild.
    File.unlink(target) unless info.directory?
    super
  end

  # The caller has created the parent directory. Exclusive creation keeps
  # duplicate routes and existing rendered outputs on the ordinary path.
  def write_new(dest)
    target = destination(dest)
    source_path = path
    File.open(source_path, "rb") do |source|
      stat = source.stat
      begin
        output = File.open(target, "wbx", stat.mode)
      rescue Errno::EEXIST
        return write(dest)
      end
      begin
        IO.copy_stream(source, output)
      ensure
        output.close
      end
      time = stat.mtime.to_i
      File.utime(time, time, target)
      self.class.mtimes[source_path] = time
    end
    true
  end

  private

  def same_build_bytes?(target)
    File.open(path, "rb") do |source|
      File.open(target, "rb") do |output|
        left = +""
        right = +""
        while source.read(256 * 1024, left)
          return false unless output.read(left.bytesize, right) && left == right
        end
        output.eof?
      end
    end
  end
end

# Custom writers and page hooks retain Jekyll's write order. Independent
# files with ordinary writers can use the filesystem concurrently.
module BuildWrites
  def process
    @build_new_output = safe && (!File.exist?(dest) || (File.directory?(dest) && Dir.empty?(dest)))
    super
  end

  def write
    return super if incremental?

    pending = {}
    group = nil
    each_site_file do |item|
      kind = build_writer_kind(item)
      key = item.destination(dest).downcase if kind
      write_build_batch(pending, group) if !pending.empty? && (group != kind || pending.key?(key))
      group = kind
      if kind
        pending[key] = item
      else
        item.write(dest)
      end
    end
    write_build_batch(pending, group) unless pending.empty?
    regenerator.write_metadata
    Jekyll::Hooks.trigger :site, :post_write, self
  end

  private

  def build_writer_kind(item)
    return :static if item.instance_of?(Jekyll::StaticFile)
    return unless @build_new_output && item.instance_of?(Jekyll::Page)
    return unless item.method(:write).owner == Jekyll::Convertible
    :page if Jekyll::Hooks.instance_variable_get(:@registry).fetch(:pages).fetch(:post_write).empty?
  end

  def write_build_batch(pending, kind)
    new_static = kind == :static && @build_new_output
    if new_static
      directories = pending.each_value.map { |item| File.dirname(item.destination(dest)) }.uniq
      directories.each { |directory| FileUtils.mkdir_p(directory) }
    end
    jobs = Queue.new
    pending.each_value { |item| jobs << item }
    jobs.close
    workers = Array.new([jobs.length, 8].min) do
      Thread.new do
        while (item = jobs.pop)
          new_static ? item.write_new(dest) : item.write(dest)
        end
      end
    end
    error = nil
    workers.each do |worker|
      begin
        worker.value
      rescue StandardError => failure
        error ||= failure
      end
    end
    raise error if error
    pending.clear
  end
end

if Jekyll::VERSION == "3.10.0" && (ARGV & %w[--watch -w]).empty?
  Jekyll::Reader.prepend(BuildDirectoryReader)
  Jekyll::EntryFilter.prepend(BuildEntryFilter)
  Jekyll::StaticFile.prepend(BuildStaticFiles)
  Jekyll::Site.prepend(BuildWrites)
  Jekyll::LiquidRenderer.include(BuildLayoutCache)
  Jekyll::LiquidRenderer::File.prepend(BuildLayouts)
  Jekyll::Site.include(BuildTemplates)
  Jekyll::FrontmatterDefaults.prepend(BuildDefaults)
  Jekyll::Tags::IncludeTag.prepend(BuildIncludes)
end

if $PROGRAM_NAME == __FILE__
  BuildStaticFiles.verify_bytes = true if ARGV.delete("--verify-static-bytes")
  preview_overlay = ARGV.delete("--preview-overlay")
  if (index = ARGV.index("--release-pack"))
    ARGV.delete_at(index)
    pack = File.expand_path(ARGV.delete_at(index) || abort("--release-pack requires a new output file"))
    Jekyll::Hooks.register(:site, :after_init) { |site| site.release_pack_path = pack }
  end
  if preview_overlay || pack || ARGV.delete("--overlay")
    require_relative "_site-overlay"
    Jekyll::Site.prepend(SiteOverlay)
    Jekyll::Site.prepend(PackedPreviewOverlay) if preview_overlay
    Jekyll::Site.prepend(PackedReleaseOverlay) if pack
  end
  ARGV.unshift("build")
  load Gem.bin_path("jekyll", "jekyll")
end
