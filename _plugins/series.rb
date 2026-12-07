# Series pages.
#
# A series comes from two places:
#
#   1. the first category of a post   ->  categories: [Series Name, Sub Topic]
#   2. an entry in _data/series.yml   ->  a series that exists before its first
#                                         post is published
#
# Every series gets a page at /series/<slug>/ that lists its posts as cards in
# reading order (oldest first). Each post is tagged with its position in the
# series, so a post page can show "02 / 06".

module SeriesPages
  class Generator < Jekyll::Generator
    safe true
    priority :low

    def generate(site)
      declared = {}
      Array(site.data["series"]).each do |entry|
        next unless entry.is_a?(Hash) && entry["name"]

        declared[entry["name"].to_s] = entry
      end

      groups = Hash.new { |hash, key| hash[key] = [] }

      site.posts.docs.each do |post|
        next if post.data["published"] == false

        categories = Array(post.data["categories"]).compact
        next if categories.empty?

        groups[categories.first.to_s] << post
      end

      # a declared series exists even when it has no posts yet
      declared.each_key { |name| groups[name] ||= [] }
      groups.each_value { |posts| posts.sort_by!(&:date) }

      ordered = groups.map { |name, posts| [name, posts, declared[name] || {}] }
      ordered.sort_by! do |name, posts, config|
        [config["order"] || 999, posts.first ? posts.first.date.to_time : Time.at(0), name]
      end

      ordered.each_with_index do |(name, posts, config), index|
        slug = Jekyll::Utils.slugify(name)
        url = "/series/#{slug}/"

        posts.each_with_index do |post, position|
          post.data["series"] = name
          post.data["series_url"] = url
          post.data["series_index"] = position + 1
          post.data["series_total"] = posts.size
        end

        page = Jekyll::PageWithoutAFile.new(site, site.source, File.join("series", slug), "index.html")
        page.content = ""
        page.data.merge!(
          "layout" => "series",
          "title" => name,
          "permalink" => url,
          "series_name" => name,
          "series_description" => config["description"],
          "series_order" => config["order"] || 999,
          "series_rank" => index + 1,
          "posts" => posts
        )
        site.pages << page
      end
    end
  end
end
