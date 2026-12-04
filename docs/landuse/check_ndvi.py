"""Quick look at the Copernicus Data Space NDVI export (issue #28).

    pip install rasterio
    python check_ndvi.py data/landuse/cdse/pechea_ndvi_summer_2021.tif

Earth Engine reference (docs/GUIDE_DOWNLOAD_PECHEA_DATA.md Step 9), median NDVI over the area:
2018 0.56, 2019 0.55, 2020 0.30, 2021 0.65, 2022 0.33, 2023 0.43, 2024 0.24, 2025 0.39.
"""
import sys

import numpy as np
import rasterio

with rasterio.open(sys.argv[1]) as src:
    print("bands:", src.count, src.descriptions, "| size:", src.width, "x", src.height,
          "| pixel:", src.res, "| crs:", src.crs)
    ndvi = src.read(1, masked=True).astype("float64")
    clear = src.read(2, masked=True).astype("float64")

ok = ndvi.compressed()
ok = ok[np.isfinite(ok)]
print(f"NDVI: median {np.median(ok):.2f}, min {ok.min():.2f}, max {ok.max():.2f}, "
      f"empty pixels {100 * (1 - ok.size / ndvi.size):.1f}%")
c = clear.compressed()
print(f"CLEAR (clear summer images per pixel): median {np.median(c):.0f}, min {c.min():.0f}, "
      f"max {c.max():.0f}, pixels with fewer than 3: {100 * (c < 3).mean():.1f}%")
