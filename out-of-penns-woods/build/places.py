import json,numpy as np
from build_util import M
g=json.load(open('out/geo.json'))
nw=g['fam'].index('No county')
for c in g['cty']:
    if c[1]=='PA' and c[0]=='Erie Triangle': c[10]=nw
    if c[1]=='PA' and c[0]=='Pennsylvania': c[10]=-2
    if c[1]=='PA' and c[0]=='No county': c[10]=-2
g['fam'][nw]='the last purchases, 1784–1792'
# name | lon | lat | tier | from | to | also | note
P='''Philadelphia|-75.148|39.95|1|1682||
Germantown|-75.173|40.036|2|1683||
Upland|-75.36|39.847|2|1644|1682|now Chester|Swedish settlement; the court for the Delaware sat here before Penn.
Chester|-75.36|39.847|2|1682|||Seat of Chester County until 1786.
Fort Christina|-75.538|39.737|1|1638|1738|now Wilmington|New Sweden’s first fort, 1638.
Wilmington|-75.545|39.742|2|1739||
Tinicum|-75.30|39.865|2|1643|1700|New Gothenburg|Governor Printz’s seat, 1643.
New Castle|-75.562|39.66|1|1651|||Fort Casimir, then New Amstel, under the Dutch.
Bristol|-74.852|40.099|3|1697|||First seat of Bucks County.
Newtown|-74.937|40.229|3|1684|||Seat of Bucks County, 1726 to 1813.
Doylestown|-75.13|40.31|3|1813|||Seat of Bucks County from 1813.
Norristown|-75.345|40.115|3|1784|||Seat of Montgomery County from 1784.
Pottstown|-75.65|40.245|3|1752||
West Chester|-75.606|39.96|3|1786|||Seat of Chester County from 1786, and so the place to look for Lancaster families before 1729.
Skippack|-75.40|40.225|3|1702|||Mennonites from Germantown, from 1702.
Easton|-75.206|40.691|2|1752|||Seat of Northampton County.
Bethlehem|-75.378|40.617|2|1741|||Moravian town; the Moravian Archives are here.
Nazareth|-75.31|40.74|3|1740||
Allentown|-75.47|40.60|3|1762||Northampton Town|
Reading|-75.927|40.336|1|1748|||Seat of Berks County.
Tulpehocken|-76.19|40.365|2|1723|1762|near Womelsdorf|Settled 1723 by families from Schoharie.
Womelsdorf|-76.184|40.362|3|1762||
Lebanon|-76.423|40.341|2|1740||Steitztown|
Ephrata|-76.18|40.18|3|1732|||The Cloister, 1732.
Pequea|-76.22|39.95|2|1710|1729|near Willow Street|The Mennonite tract of 1710.
Lancaster|-76.3055|40.038|1|1730|||Seat of Lancaster County.
Donegal|-76.56|40.10|3|1722||
Wright’s Ferry|-76.51|40.03|2|1730|1787|now Columbia|
Columbia|-76.505|40.033|3|1788||
York|-76.7277|39.963|1|1741|||Seat of York County.
Hanover|-76.983|39.8007|3|1763||McAllister’s Town|Laid out on Digges’s Choice, a Maryland grant inside Pennsylvania.
Gettysburg|-77.231|39.83|3|1786|||Seat of Adams County from 1800.
Harris’s Ferry|-76.889|40.2565|1|1719|1784|now Harrisburg|
Harrisburg|-76.889|40.2565|1|1785|||Seat of Dauphin County from 1785; state capital from 1812.
Carlisle|-77.189|40.2015|1|1751|||Seat of Cumberland County.
Shippensburg|-77.52|40.0506|2|1730|||First seat of Cumberland County, 1750.
Chambersburg|-77.661|39.9376|2|1764||Falling Spring|Seat of Franklin County from 1784.
Sunbury|-76.795|40.866|2|1772||Fort Augusta, 1756; Shamokin|Seat of Northumberland County.
Shamokin|-76.795|40.88|2|1700|1755|now Sunbury|Chief Indian town of the province, at the forks of the Susquehanna.
Fort Augusta|-76.795|40.88|2|1756|1771|now Sunbury|
Williamsport|-77.01|41.241|2|1795|||Seat of Lycoming County.
Lock Haven|-77.447|41.137|3|1833||
Bellefonte|-77.778|40.913|3|1795|||Seat of Centre County from 1800.
Lewistown|-77.571|40.599|3|1790|||Seat of Mifflin County.
Huntingdon|-78.010|40.485|2|1767|||Seat of Huntingdon County from 1787.
Wyoming|-75.885|41.246|1|1762|1770|now Wilkes-Barre|First Connecticut settlement, 1762; destroyed 1763; resettled 1769.
Wilkes-Barre|-75.881|41.246|1|1771|||Seat of Westmoreland, Connecticut, and then of Luzerne County.
Scranton|-75.663|41.409|3|1840||
Gnadenhütten|-75.71|40.825|3|1746|1755|now Lehighton|Moravian mission, burned 24 November 1755.
Penn’s Creek|-76.90|40.85|3|1754|1755||Attacked 16 October 1755.
Stroudsburg|-75.195|40.987|3|1799||Fort Penn; Dansbury|
Milford|-74.80|41.322|3|1796|||Seat of Pike County.
Port Jervis|-74.695|41.375|3|1825||Minisink|
Towanda|-76.443|41.767|3|1812||
Tioga Point|-76.516|41.96|3|1786||Athens|
Bedford|-78.504|40.0187|1|1758||Raystown|Seat of Bedford County.
Fort Cumberland|-78.765|39.6506|2|1755|1786|now Cumberland, Maryland|
Cumberland|-78.765|39.6506|3|1787||
Fort Ligonier|-79.238|40.243|2|1758|1799|now Ligonier|
Hannastown|-79.50|40.345|3|1773|1782||First seat of Westmoreland County; burned 1782.
Greensburg|-79.545|40.301|2|1785|||Seat of Westmoreland County.
Fort Duquesne|-80.006|40.4417|1|1754|1757|now Pittsburgh|
Fort Pitt|-80.006|40.4417|1|1758|1763|now Pittsburgh|
Pittsburgh|-80.006|40.4417|1|1764|||Seat of Allegheny County from 1788.
Redstone|-79.885|40.022|2|1759|1784|Fort Burd; now Brownsville|Boat-building landing on the Monongahela.
Brownsville|-79.885|40.022|2|1785||Redstone|
Uniontown|-79.717|39.90|3|1776|||Seat of Fayette County from 1783.
Washington|-80.246|40.174|2|1781||Catfish Camp|Seat of Washington County. Virginia held its Augusta Town court nearby.
Venango|-79.82|41.39|3|1753|1794|now Franklin|
Franklin|-79.83|41.398|3|1795||
Kittanning|-79.523|40.816|3|1756||
Presque Isle|-80.09|42.13|2|1753|1794|now Erie|
Erie|-80.085|42.129|2|1795||
Meadville|-80.151|41.641|3|1788||
Cherry Tree|-78.80|40.725|3|1768||Canoe Place|Corner of the 1768 purchase.
Annapolis|-76.49|38.978|2|1694||
Baltimore|-76.612|39.287|1|1729||
Frederick|-77.41|39.414|2|1745||
Hagerstown|-77.72|39.642|2|1762||Elizabethtown|
Washington, D.C.|-77.03|38.9|2|1800||
Shepherdstown|-77.804|39.43|3|1762||Mecklenburg|
Winchester|-78.163|39.186|1|1744||Frederick Town|
Harrisonburg|-78.869|38.449|3|1780||
Staunton|-79.072|38.15|2|1747||Augusta Court House|
Lexington|-79.443|37.784|3|1778||
Big Lick|-79.941|37.271|2|1748|1882|now Roanoke|
Fort Chiswell|-80.945|36.945|3|1758||
Abingdon|-81.975|36.71|3|1778||Wolf Hills|
Bethabara|-80.297|36.156|3|1753||Wachovia|The first Moravian town in North Carolina, November 1753.
Salem|-80.243|36.087|2|1766||now Winston-Salem|
Salisbury|-80.474|35.671|1|1755|||Seat of Rowan County.
Charlotte|-80.843|35.227|2|1768||
Hillsborough|-79.10|36.075|3|1754||
Cumberland Gap|-83.675|36.604|2|1750||
Boonesborough|-84.265|37.90|2|1775||
Lexington, Ky.|-84.50|38.047|2|1779||
Louisville|-85.76|38.256|1|1778||The Falls|
Limestone|-83.75|38.645|2|1784|1798|now Maysville|The usual landing for Kentucky.
Maysville|-83.75|38.645|3|1799||
Cincinnati|-84.512|39.10|1|1788||
Marietta|-81.455|39.415|2|1788||Fort Harmar, 1785|
Wheeling|-80.72|40.067|2|1769||Fort Henry|
Chillicothe|-82.98|39.333|3|1796||
Lancaster, Ohio|-82.60|39.714|3|1800||New Lancaster|Named by Pennsylvanians.
Canton|-81.375|40.80|3|1805||
Wooster|-81.935|40.805|3|1808||
Millersburg|-81.918|40.554|3|1824|||Seat of Holmes County.
Columbus|-82.999|39.961|2|1812||
Cleveland|-81.694|41.50|2|1796||
Vincennes|-87.528|38.677|2|1732||
Shawneetown|-88.13|37.70|2|1810|||The land office for southern Illinois opened here in 1812–14.
Kaskaskia|-89.91|37.92|3|1703||
Detroit|-83.05|42.33|2|1701||
New York|-74.01|40.705|1|1625||
Albany|-73.755|42.652|2|1624||
Newburgh|-74.01|41.503|3|1709|||The upper end of the Great Valley, on the Hudson.
Kingston|-74.0|41.927|3|1652||Esopus|
Schoharie|-74.313|42.666|2|1713|||Palatine villages from 1713.
Hartford|-72.68|41.764|2|1636||
Burlington|-74.857|40.077|3|1677||
Trenton|-74.765|40.22|2|1719||'''
o=[]
for l in P.split('\n'):
    f=(l+'|||||').split('|')[:8]
    x,y=M((float(f[1]),float(f[2])))
    o.append([f[0],round(x),round(y),int(f[3]),int(f[4]),int(f[5]) if f[5] else 9999,f[6],f[7]])
g['places']=o
# ground names: text, lon, lat, angle, size, min px/km, max px/km, class, from
N='''Atlantic Ocean|-73.4|39.0|-35|15|0|9|w
Delaware Bay|-75.13|39.10|-55|11|.25|9|w
Chesapeake Bay|-76.33|38.55|-80|11|.2|9|w
Lake Erie|-81.0|42.05|-22|14|0|9|w
Lake Ontario|-78.6|43.45|0|13|0|9|w
Delaware|-74.92|41.10|-38|10.5|1|9|r
Schuylkill|-75.80|40.27|28|10.5|1.3|9|r
Lehigh|-75.58|40.70|62|10|1.6|9|r
Susquehanna|-76.62|40.10|42|11|.8|9|r
North Branch|-76.35|41.035|-16|10|1.1|9|r
West Branch|-77.65|41.27|-8|10|1.1|9|r
Juniata|-77.45|40.56|-14|10.5|1.1|9|r
Allegheny|-79.62|41.06|80|10.5|1.1|9|r
Monongahela|-79.955|40.17|-80|10.5|1.3|9|r
Youghiogheny|-79.50|39.93|55|10|1.6|9|r
Ohio|-82.35|38.50|-42|13|.2|1.2|r
Ohio|-86.6|37.99|10|13|.2|1.2|r
Potomac|-77.40|39.09|18|10.5|.5|9|r
Shenandoah|-78.45|38.70|-52|10|.9|9|r
James|-78.0|37.66|-10|10.5|.35|3|r
Hudson|-73.93|42.2|-78|10.5|.35|3|r
Yadkin|-80.62|36.17|-20|10|.5|3|r
Conestoga|-76.19|40.10|-28|9.5|2.6|9|r
Swatara|-76.62|40.28|-24|9.5|2.6|9|r
Tulpehocken|-76.08|40.40|-8|9.5|3.2|9|r
Lackawaxen|-75.16|41.47|-6|9.5|1.8|9|r
Blue Mountain|-76.38|40.535|-14|12|1.1|9|m
Blue Mountain|-77.36|40.285|-32|12|1.3|9|m
South Mountain|-77.42|39.96|-55|11|1.4|9|m
Tuscarora Mountain|-77.62|40.31|-42|10.5|2|9|m
Allegheny Front|-78.42|40.66|-52|12|1.1|9|m
Laurel Hill|-79.20|40.10|-62|11|1.5|9|m
Chestnut Ridge|-79.42|40.19|-60|10.5|1.8|9|m
Blue Ridge|-78.68|38.18|-46|11|.45|3|m
Pocono Plateau|-75.42|41.17|-14|11|1.3|9|m
Catskills|-74.4|42.1|-20|10.5|.5|3|m
Great Valley|-77.44|40.115|-30|14|1.3|9|v
Great Valley|-75.95|40.51|-15|14|1.3|9|v
Valley of Virginia|-79.02|38.36|-47|13|.45|3|v
VIRGINIA|-78.3|37.35|0|13|.2|1|s
NORTH CAROLINA|-79.2|35.55|0|12|.2|1|s
MARYLAND|-76.75|39.1|0|11|.4|1.4|s
NEW JERSEY|-74.55|39.95|-60|11|.4|1.6|s
NEW YORK|-75.6|42.75|0|13|.2|1.2|s
CONNECTICUT|-72.85|41.6|0|10.5|.4|1.6|s
KENTUCKY|-85.3|37.35|0|13|.2|1.2|s|1776
OHIO|-82.7|40.55|0|13|.2|1.2|s|1796
INDIANA|-86.3|39.9|0|13|.2|1.2|s|1800
UPPER CANADA|-80.4|42.85|0|11|.2|1.2|s|1791'''
g['names']=[]
for l in N.split('\n'):
    f=l.split('|'); x,y=M((float(f[1]),float(f[2]))); g['names'].append([f[0],round(x),round(y),float(f[3]),float(f[4]),float(f[5]),float(f[6]),f[7],int(f[8]) if len(f)>8 else 0])
fr={'wide':(-89.6,34.9,-72.6,43.1),'east':(-81.9,35.2,-72.9,42.9),'pa':(-80.75,39.5,-74.5,42.15),'se':(-77.35,39.62,-74.6,41.02),'delaware':(-76.0,39.35,-74.55,40.35),'lancaster':(-77.3,39.65,-75.4,40.62),'ne':(-77.0,40.55,-72.9,42.1),'west':(-81.0,39.55,-78.0,41.1),'valley':(-81.6,35.4,-74.8,40.7),'susq':(-77.6,39.75,-73.6,42.85),'river':(-88.7,36.5,-77.2,41.9),'ohio':(-86.5,36.6,-77.5,41.6)}
g['frames']={k:[*map(round,M(v[:2])),*map(round,M(v[2:]))] for k,v in fr.items()}
s=json.dumps(g,separators=(',',':'),ensure_ascii=False); open('out/geo2.json','w').write(s); print(len(s),len(o))
