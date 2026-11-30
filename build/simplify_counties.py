"""把內政部《直轄市、縣市界線（TWD97 經緯度）》shapefile 簡化成網頁用的 GeoJSON。

用法：python3 build/simplify_counties.py <shapefile 路徑（不含副檔名）> <輸出 JSON> <簡化容差（度）> <最小島嶼面積（平方度）>
例：... county tw_counties.json 0.004 0.0004
"""
import sys, json, shapefile
from shapely.geometry import shape, mapping, MultiPolygon, Polygon
from shapely.geometry.polygon import orient
src, out, tol, min_area = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
r = shapefile.Reader(src, encoding='utf-8')
print([f[0] for f in r.fields[1:]])
feats = []
def rnd(geom, nd=3):
    def ring(c): return [[round(x, nd), round(y, nd)] for x, y in c]
    def poly(p): return [ring(p.exterior.coords)] + [ring(i.coords) for i in p.interiors]
    if geom.geom_type == 'Polygon':
        return {'type': 'Polygon', 'coordinates': poly(geom)}
    return {'type': 'MultiPolygon', 'coordinates': [poly(p) for p in geom.geoms]}
for sr in r.iterShapeRecords():
    rec = sr.record.as_dict()
    g = shape(sr.shape.__geo_interface__)
    polys = list(g.geoms) if g.geom_type == 'MultiPolygon' else [g]
    # 太小的島嶼與內環略去；但每個縣市至少留最大的一塊（保留大的內環，例如新北市包住臺北市）
    polys = sorted((Polygon(p.exterior, [i for i in p.interiors if Polygon(i).area >= min_area]) for p in polys), key=lambda p: -p.area)
    keep = [p for i, p in enumerate(polys) if i == 0 or p.area >= min_area]
    simp = [p.simplify(tol, preserve_topology=True) for p in keep]
    # d3-geo 要外環順時針、內環逆時針
    simp = [orient(p, sign=-1.0) for p in simp if not p.is_empty and p.area > 0]
    geom = simp[0] if len(simp) == 1 else MultiPolygon(simp)
    name = rec.get('COUNTYNAME') or rec.get('COUNTYNAM') or str(rec)
    feats.append({'type': 'Feature', 'properties': {'name': name}, 'geometry': rnd(geom)})
    print(name, len(polys), '->', len(simp))
fc = {'type': 'FeatureCollection', 'features': feats}
s = json.dumps(fc, ensure_ascii=False, separators=(',', ':'))
open(out, 'w', encoding='utf-8').write(s)
print('bytes', len(s.encode()))
