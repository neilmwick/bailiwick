import json
def st(a,b): return {"rasterFunction":"Stretch","rasterFunctionArguments":{"StretchType":5,"Statistics":[[a,b,(a+b)/2,100]],"DRA":False,"Min":0,"Max":255,"Raster":"$$"},"outputPixelType":"U8"}
R=json.dumps({"rasterFunction":"CompositeBand","rasterFunctionArguments":{"Rasters":[st(0,510),st(510,1020),st(1020,2040)]},"outputPixelType":"U8"},separators=(',',':'))
E={'pa':(-9006000,4779000,736000,460000),'se':(-8690000,4795000,400000,250000),'wide':(-10090000,4055000,2080000,1300000)}
for n,(x,y,w,h) in E.items():
    for j in (0,1):
        for i in (0,1):
            b=(x+i*w/2,y+h/2-j*h/2,x+(i+1)*w/2,y+h-j*h/2)
            print(n,j,i,"https://gis.ngdc.noaa.gov/arcgis/rest/services/DEM_mosaics/DEM_global_mosaic/ImageServer/exportImage?bbox=%d,%d,%d,%d&bboxSR=3857&imageSR=3857&size=1360,850&format=png&interpolation=RSP_BilinearInterpolation&renderingRule="%b+R+"&f=image")
