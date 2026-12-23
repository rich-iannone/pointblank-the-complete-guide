-- Each Markdown table goes in a div that scrolls sideways (Bootstrap's table-responsive), so that
-- a table too wide for a phone's screen scrolls by itself instead of the whole page. The reports
-- made by Pointblank are raw HTML, which this doesn't reach, and they scroll in their own div

function Table(tbl)
  if not quarto.doc.is_format("html") then
    return nil
  end
  return pandoc.Div(tbl, pandoc.Attr("", { "table-responsive" }))
end
