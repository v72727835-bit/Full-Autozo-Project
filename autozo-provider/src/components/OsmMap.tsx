import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { colors } from '../theme';

export interface LatLng { latitude: number; longitude: number }
/** Road distance of the two legs, in km (null when the road route could not be loaded). */
export interface TripKm { going: number | null; back: number | null }

/**
 * A free OpenStreetMap map, drawn with Leaflet inside a WebView — the same
 * maps the Autozo website uses, so there is no Google Maps key to manage.
 *
 * With `start` it shows the whole trip: from where the provider started to the
 * customer (solid line, "Going") and from the customer back to the start
 * (dashed line, "Return"), following the roads when the free route service
 * answers, else straight lines. The provider's live position is the bike.
 */
export function OsmMap({ rider, destination, start, startLabel = 'Start', height = 210, onTrip }: {
  rider?: LatLng | null; destination: LatLng; start?: LatLng | null; startLabel?: string; height?: number; onTrip?: (km: TripKm) => void;
}) {
  // The live position is pushed into the page, so the map (and its road route) is not reloaded on every move.
  const web = useRef<React.ComponentRef<typeof WebView>>(null);
  const loaded = useRef(false);
  const firstRider = useRef(rider ?? null);
  const html = useMemo(() => {
    const r = firstRider.current ? [firstRider.current.latitude, firstRider.current.longitude] : null;
    const d = [destination.latitude, destination.longitude];
    const s = start ? [start.latitude, start.longitude] : null;
    return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>html,body,#m{height:100%;margin:0}#m{background:#e8eef2}
.lg{position:absolute;z-index:999;left:8px;bottom:8px;background:rgba(255,255,255,.92);border-radius:8px;padding:5px 8px;font:600 11px sans-serif;color:#0F172A;box-shadow:0 1px 3px rgba(0,0,0,.25)}
.lg i{display:inline-block;width:18px;height:0;border-top:4px solid ${colors.primary};vertical-align:middle;margin-right:5px}
.lg i.b{border-top:4px dashed #16A34A}</style></head>
<body><div id="m"></div>${s ? `<div class="lg"><div><i></i>Going</div><div><i class="b"></i>Return</div></div>` : ''}
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  var d=${JSON.stringify(d)}, r=${JSON.stringify(r)}, s=${JSON.stringify(s)};
  var map=L.map('m',{zoomControl:true,attributionControl:false}).setView(d,15);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(map);
  function post(m){ try{ window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(m)); }catch(e){} }
  var home=L.divIcon({html:'<div style="background:#DC2626;width:20px;height:20px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>',className:'',iconSize:[20,20],iconAnchor:[10,20]});
  L.marker(d,{icon:home}).addTo(map).bindPopup('Customer');
  var pts=[d];
  if(s){
    var flag=L.divIcon({html:'<div style="background:#16A34A;color:#fff;font:800 10px sans-serif;padding:3px 6px;border-radius:6px;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);white-space:nowrap">${startLabel.replace(/'/g, '')}</div>',className:'',iconSize:[60,20],iconAnchor:[30,10]});
    L.marker(s,{icon:flag}).addTo(map).bindPopup('Where you started. You come back here.');
    pts.push(s);
    var going=L.polyline([s,d],{color:'${colors.primary}',weight:5,opacity:.9}).addTo(map);
    var back=L.polyline([d,s],{color:'#16A34A',weight:4,dashArray:'8,8',opacity:.9}).addTo(map);
    function leg(a,b,line){
      return fetch('https://router.project-osrm.org/route/v1/driving/'+a[1]+','+a[0]+';'+b[1]+','+b[0]+'?overview=full&geometries=geojson')
        .then(function(x){return x.json();})
        .then(function(j){ var rt=j&&j.routes&&j.routes[0]; if(!rt) return null;
          line.setLatLngs(rt.geometry.coordinates.map(function(c){return [c[1],c[0]];}));
          return Math.round(rt.distance/100)/10; })
        .catch(function(){return null;});
    }
    Promise.all([leg(s,d,going),leg(d,s,back)]).then(function(km){ post({type:'trip',going:km[0],back:km[1]}); });
  }
  var bike=L.divIcon({html:'<div style="background:${colors.primary};width:26px;height:26px;border-radius:50%;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px">\\uD83D\\uDEB2</div>',className:'',iconSize:[26,26],iconAnchor:[13,13]});
  var me=null, meLine=null;
  window.setMe=function(lat,lng){
    var p=[lat,lng];
    if(!me){ me=L.marker(p,{icon:bike}).addTo(map).bindPopup('You'); }
    else me.setLatLng(p);
    if(!s){ if(!meLine) meLine=L.polyline([p,d],{color:'${colors.primary}',weight:4,dashArray:'8,6'}).addTo(map); else meLine.setLatLngs([p,d]); }
  };
  if(r){ window.setMe(r[0],r[1]); pts.push(r); }
  if(pts.length>1) map.fitBounds(pts,{padding:[40,40]});
</script></body></html>`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destination.latitude, destination.longitude, start?.latitude, start?.longitude, startLabel]);

  useEffect(() => {
    if (rider && loaded.current) web.current?.injectJavaScript(`window.setMe && window.setMe(${rider.latitude},${rider.longitude}); true;`);
  }, [rider]);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { type?: string; going?: number | null; back?: number | null };
      if (m.type === 'trip') onTrip?.({ going: m.going ?? null, back: m.back ?? null });
    } catch {
      /* not ours */
    }
  };

  return (
    <View style={[styles.wrap, { height }]}>
      <WebView
        ref={web}
        source={{ html }}
        onLoadEnd={() => {
          loaded.current = true;
          if (rider) web.current?.injectJavaScript(`window.setMe && window.setMe(${rider.latitude},${rider.longitude}); true;`);
        }}
        style={styles.web}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        androidLayerType="hardware"
        onMessage={onMessage}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 16, overflow: 'hidden', backgroundColor: colors.card },
  web: { flex: 1, backgroundColor: '#e8eef2' },
});
