"""Check the downloaded XLSX against its kept-local original and ECMA DrawingML XSD."""
from collections import Counter
from pathlib import Path
from posixpath import dirname, join, normpath
import sys
from zipfile import ZipFile
from lxml import etree as E

original, output, schema_path = map(Path, sys.argv[1:4])
schema = E.XMLSchema(E.parse(str(schema_path)))
with ZipFile(original) as old, ZipFile(output) as out:
    assert out.testzip() is None
    drawing = "xl/drawings/drawing5.xml"
    rel = "xl/drawings/_rels/drawing5.xml.rels"
    root = E.fromstring(out.read(drawing))
    schema.assertValid(root)
    ids = [n.get("id") for n in root.iter("{*}cNvPr")]
    assert len(ids) == len(set(ids))
    walls = [a.find(".//{*}xfrm") for a in root if a.find(".//{*}cNvPr").get("name") == "壁"]
    assert any(x.get("rot") is None and int(x.find("{*}ext").get("cy")) >
               3 * int(x.find("{*}ext").get("cx")) for x in walls)
    links = {r.get("Id"): r.get("Target") for r in E.fromstring(out.read(rel))}
    assert all(normpath(join(dirname(drawing), t)) in out.namelist() for t in links.values())
    for x in root.iter("{*}blip"):
        assert x.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed") in links
    sheet = "xl/worksheets/sheet6.xml"
    for name in old.namelist():
        if name not in {sheet, "xl/worksheets/sheet1.xml", "xl/workbook.xml", drawing, rel, "[Content_Types].xml"}:
            assert old.read(name) == out.read(name), name
    src, dst = (E.fromstring(z.read(sheet)) for z in (old, out))
    for tag in ("cols", "pageSetup", "pageMargins", "printOptions", "mergeCells", "sheetFormatPr", "sheetProtection"):
        assert [E.tostring(n) for n in src.findall("{*}"+tag)] == [E.tostring(n) for n in dst.findall("{*}"+tag)], tag
    print(Counter(n.tag.split("}")[-1] for a in root for n in a))
    print("DrawingML schema, independent vertical wall, image relationships, and print settings verified")
