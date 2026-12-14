# Reading time, counted on the rendered text rather than the HTML.

module ReadingTime
  def reading_time(html)
    text = html.to_s.gsub(/<[^>]+>/, " ")
    words = text.split.size
    [(words / 200.0).ceil, 1].max
  end
end

Liquid::Template.register_filter(ReadingTime)
