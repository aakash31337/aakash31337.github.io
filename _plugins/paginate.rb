# Pagination for every list that can grow long.
#
#   /series/                 series, 6 per page
#   /series/<slug>/          posts of one series, 8 per page
#   /tags/<slug>/            posts of one tag or category, 12 per page
#   /archives/               all posts, 20 per page
#
# Page 1 keeps the plain URL, later pages live at <url>page/2/, <url>page/3/ ...
# A paginated page gets `page.paginator` (page, total_pages, prev_url, next_url,
# pages, first_index, per_page, total). Series pages also keep the full list in
# `page.all_posts`, because `page.posts` only holds the current page.

module Pagination
  class Generator < Jekyll::Generator
    safe true
    priority :lowest

    SERIES_INDEX = 6
    SERIES_POSTS = 8
    TERM_POSTS = 12
    ARCHIVE_POSTS = 20
    HOME_LATEST = 6
    HOME_REGIONS = 6

    def generate(site)
      pages = site.pages.dup
      all_posts = site.posts.docs.reject { |post| post.data["published"] == false }.sort_by(&:date).reverse

      series_pages = pages.select { |page| page.data["layout"] == "series" }
      series_pages.each { |page| page.data["all_posts"] = page.data["posts"] }
      ordered = series_pages.sort_by { |page| page.data["series_rank"].to_i }

      home = pages.find { |page| page.url == "/" }
      if home
        home.data["latest"] = all_posts.first(HOME_LATEST)
        home.data["regions"] = ordered.first(HOME_REGIONS)
        home.data["region_total"] = ordered.size
      end

      index = pages.find { |page| page.url == "/series/" }
      if index
        index.data["items"] = ordered
        paginate(site, index, "items", SERIES_INDEX)
      end

      archive = pages.find { |page| page.url == "/archives/" }
      if archive
        archive.data["posts"] = all_posts
        paginate(site, archive, "posts", ARCHIVE_POSTS)
      end

      series_pages.each { |page| paginate(site, page, "posts", SERIES_POSTS) }
      pages.select { |page| page.data["layout"] == "list" }.each { |page| paginate(site, page, "posts", TERM_POSTS) }
    end

    private

    def paginate(site, page, key, per_page)
      items = Array(page.data[key])
      total = [(items.size / per_page.to_f).ceil, 1].max
      base = page.url
      urls = (1..total).map { |n| n == 1 ? base : "#{base}page/#{n}/" }
      links = urls.each_with_index.map { |url, i| { "n" => i + 1, "url" => url } }

      (1..total).each do |n|
        slice = items[(n - 1) * per_page, per_page] || []
        paginator = {
          "page" => n,
          "total_pages" => total,
          "per_page" => per_page,
          "total" => items.size,
          "first_index" => (n - 1) * per_page + 1,
          "prev_url" => n > 1 ? urls[n - 2] : nil,
          "next_url" => n < total ? urls[n] : nil,
          "pages" => links
        }

        if n == 1
          page.data[key] = slice
          page.data["paginator"] = paginator
          next
        end

        extra = Jekyll::PageWithoutAFile.new(site, site.source, File.join(base.sub(%r{^/}, ""), "page", n.to_s), "index.html")
        extra.content = ""
        extra.data.merge!(page.data.reject { |name, _| name == "nav_order" })
        extra.data.merge!(
          key => slice,
          "paginator" => paginator,
          "permalink" => urls[n - 1],
          "pagination_extra" => true
        )
        site.pages << extra
      end
    end
  end
end
