"""
Extracts what the topography maps need from PDOK's TOP250NL (Kadaster, CC BY 4.0) into GeoJSON
in WGS84, next to the other raw map data in data/raw/geo/pdok:
- water.geojson: named water areas (lakes, wide rivers, estuaries)
- waterways.geojson: named waterways as lines
- places.geojson: the smaller towns as points, with their number of inhabitants
- towns.geojson: the larger towns as areas, with their number of inhabitants
- forests.geojson: woods and drifting sand, to draw the wooded landscapes

Run with: py -I scripts/pdok-extract.py ../../data/raw/geo/pdok/top250nl.gpkg
"""
import json
import os
import sqlite3
import struct
import sys

gpkg = sys.argv[1]
out = os.path.dirname(os.path.abspath(gpkg))
db = sqlite3.connect(gpkg)

K = [(0, 1, 3235.65389), (2, 0, -32.58297), (0, 2, -0.24750), (2, 1, -0.84978), (0, 3, -0.06550), (2, 2, -0.01709),
     (1, 0, -0.00738), (4, 0, 0.00530), (2, 3, -0.00039), (4, 1, 0.00033), (1, 1, -0.00012)]
L = [(1, 0, 5260.52916), (1, 1, 105.94684), (1, 2, 2.45656), (3, 0, -0.81885), (1, 3, 0.05594), (3, 1, -0.05607),
     (0, 1, 0.01199), (3, 2, -0.00256), (1, 4, 0.00128), (0, 2, 0.00022), (2, 0, -0.00022), (5, 0, 0.00026)]


def wgs(x, y):
    """Rijksdriehoek (EPSG:28992) to WGS84, to about a metre."""
    dx, dy = (x - 155000) * 1e-5, (y - 463000) * 1e-5
    lat = 52.15517440 + sum(k * dx ** p * dy ** q for p, q, k in K) / 3600
    lon = 5.38720621 + sum(k * dx ** p * dy ** q for p, q, k in L) / 3600
    return [round(lon, 5), round(lat, 5)]


def geometry(blob):
    """GeoPackage binary: a header, then well-known binary."""
    flags = blob[3]
    env = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[(flags >> 1) & 7]
    pos = [8 + env]

    def read(fmt):
        v = struct.unpack_from(fmt, blob, pos[0])
        pos[0] += struct.calcsize(fmt)
        return v

    def geom():
        (bo,) = read('B')
        e = '<' if bo == 1 else '>'
        (t,) = read(e + 'I')
        dims = 2
        if t > 3000: dims, t = 4, t - 3000
        elif t > 2000: dims, t = 3, t - 2000
        elif t > 1000: dims, t = 3, t - 1000
        if t & 0x80000000: dims, t = 3, t & 0xFFFF
        pt = lambda: wgs(*read(e + 'd' * dims)[:2])
        seq = lambda: [pt() for _ in range(read(e + 'I')[0])]
        if t == 1: return {'type': 'Point', 'coordinates': pt()}
        if t == 2: return {'type': 'LineString', 'coordinates': seq()}
        if t == 3: return {'type': 'Polygon', 'coordinates': [seq() for _ in range(read(e + 'I')[0])]}
        if t in (4, 5, 6):
            parts = [geom() for _ in range(read(e + 'I')[0])]
            name = {4: 'MultiPoint', 5: 'MultiLineString', 6: 'MultiPolygon'}[t]
            return {'type': name, 'coordinates': [p['coordinates'] for p in parts]}
        raise ValueError(f'geometry type {t}')

    return geom()


def dump(name, sql, props):
    feats = []
    for row in db.execute(sql):
        feats.append({'type': 'Feature', 'properties': dict(zip(props, row[1:])), 'geometry': geometry(row[0])})
    with open(os.path.join(out, name), 'w', encoding='utf-8') as f:
        json.dump({'type': 'FeatureCollection', 'features': feats}, f, ensure_ascii=False)
    print(name, len(feats))


dump('water.geojson', "select geom, nederlandse_naam, type_water from top250nl_waterdeel_vlak where nederlandse_naam is not null", ['name', 'type'])
dump('waterways.geojson', "select geom, nederlandse_naam, breedteklasse from top250nl_waterdeel_lijn where nederlandse_naam is not null", ['name', 'width'])
dump('places.geojson', "select geom, nederlandse_naam, type_gebied, aantal_inwoners from top250nl_plaats_punt where nederlandse_naam is not null", ['name', 'type', 'inhabitants'])
dump('forests.geojson', "select geom, type_landgebruik from top250nl_terrein_vlak where type_landgebruik in ('bos', 'zand')", ['type'])
dump('towns.geojson', "select geom, nederlandse_naam, type_gebied, aantal_inwoners from top250nl_plaats_vlak where nederlandse_naam is not null", ['name', 'type', 'inhabitants'])
