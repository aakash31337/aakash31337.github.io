# Category and tag pages.
#
# One page per category at /categories/<slug>/ and one per tag at /tags/<slug>/,
# newest post first. The index pages read site.categories / site.tags directly,
# so nothing has to be registered.

module TaxonomyPages
  class Generator < Jekyll::Generator
    safe true
    priority :low

    def generate(site)
      { "categories" => "category", "tags" => "tag" }.each do |field, kind|
        groups = Hash.new { |hash, key| hash[key] = [] }

        site.posts.docs.each do |post|
          next if post.data["published"] == false

          Array(post.data[field]).each { |term| groups[term.to_s] << post }
        end

        groups.each do |name, posts|
          posts.sort_by!(&:date).reverse!
          slug = Jekyll::Utils.slugify(name)

          page = Jekyll::PageWithoutAFile.new(site, site.source, File.join(field, slug), "index.html")
          page.content = ""
          page.data.merge!(
            "layout" => "list",
            "title" => name,
            "permalink" => "/#{field}/#{slug}/",
            "list_kind" => kind,
            "list_root" => "/#{field}/",
            "posts" => posts
          )
          site.pages << page
        end
      end
    end
  end
end
