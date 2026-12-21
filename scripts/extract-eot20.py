"""Regenerate Hadaq's 10-point harmonic subset.

Use the final ocean_tides.zip inside SEANOE 85762.zip (doi:10.17882/79489).
Install h5py in a virtual environment. Run from the repository root.
"""
import cmath
import io
import json
import math
from pathlib import Path
import re
import sys
import zipfile

import h5py


def extract(grid, lat, lon):
    """Bilinear interpolation of complex amplitudes. Exclude masked land nodes."""
    y = (lat + 90) * 8
    x = lon * 8
    z, weight = 0j, 0
    for j in {int(y), math.ceil(y)}:
        for i in {int(x), math.ceil(x)}:
            assert grid['lat'][j] == j / 8 - 90 and grid['lon'][i] == i / 8
            amplitude = grid['amplitude'][j, i]
            if amplitude == 0:  # NetCDF _FillValue
                continue
            phase = grid['phase'][j, i]
            w = (1 - abs(y - j)) * (1 - abs(x - i))
            z += w * cmath.rect(amplitude / 100, math.radians(phase))
            weight += w
    if not weight:
        raise ValueError(f'No ocean cells near {lat}, {lon}')
    return [round(abs(z / weight), 6), round(math.degrees(cmath.phase(z)) % 360, 4)]


if __name__ == '__main__':
    source = Path('src/marine/model.ts').read_text()
    coords = re.findall(r"id: '([a-z-]+)'.*?lat: ([\d.]+), lon: ([\d.]+)", source)
    assert coords
    data = {key: {} for key, _, _ in coords}
    with zipfile.ZipFile(sys.argv[1]) as archive:
        # Exclude the annual, semiannual and solar diurnal bands, which can
        # contain strong seasonal and meteorological signals.
        for name in '2N2 J1 K1 K2 M2 M4 MF MM N2 O1 P1 Q1 S2 T2'.split():
            file = io.BytesIO(archive.read(f'ocean_tides/{name}_ocean_eot20.nc'))
            with h5py.File(file, 'r') as grid:
                assert grid['amplitude'].attrs['units'] == b'cm'
                assert grid['phase'].attrs['units'] == b'degrees'
                for key, lat, lon in coords:
                    data[key][name] = extract(grid, float(lat), float(lon))
    out = Path('src/marine/eot20.json')
    out.write_text('{\n' + ',\n'.join(f'  "{key}": {json.dumps(c)}' for key, c in data.items()) + '\n}\n')
