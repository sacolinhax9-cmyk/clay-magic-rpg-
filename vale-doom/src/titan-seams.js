// Split and cap the original textured surface at the arm seams.
// Each clipped polygon uses one piece's rig; no triangle can bridge arm and torso.
export function splitTitanSurface(p,n,uv,idx,groups){
 if(groups.length!==p.length/3)throw Error('Mapa de juntas do Titã inválido.');
 const positions=[],normal=[],tex=[],piece=[],tris=[],cache=new Map(),seams=new Map();
 const add=(a,b,g)=>{
  const key=[Math.min(a,b),Math.max(a,b),g].join('/');
  if(cache.has(key))return cache.get(key);
  const id=piece.length;cache.set(key,id);piece.push(g);
  for(let j=0;j<3;j++){positions.push((p[3*a+j]+p[3*b+j])/2);normal.push((n[3*a+j]+n[3*b+j])/2);}
  for(let j=0;j<2;j++)tex.push((uv[2*a+j]+uv[2*b+j])/2);
  return id;
 };
 const point=i=>positions.slice(3*i,3*i+3);
 const positionKey=i=>point(i).map(x=>Math.round(x*1e5)).join('/');
 for(let i=0;i<idx.length;i+=3){
  const face=Array.from(idx.subarray(i,i+3)),range=[...new Set(face.map(v=>groups[v]))];
  for(const group of range){
   const poly=[],cuts=[];
   for(let k=0;k<3;k++){
    const a=face[k],b=face[(k+1)%3];
    if(groups[a]===group)poly.push(add(a,a,group));
    if((groups[a]===group)!==(groups[b]===group)){
     const v=add(a,b,group);poly.push(v);cuts.push(v);
    }
   }
   for(let k=1;k+1<poly.length;k++)tris.push(poly[0],poly[k],poly[k+1]);
   if(cuts.length===2){
    if(!seams.has(group))seams.set(group,[]);
    seams.get(group).push(cuts);
   }
  }
 }
 // Fill the hidden underside of each separate piece with the source texture.
 for(const [group,edges] of seams){
  const graph=new Map(),edgeIds=new Set();
  const put=(a,b)=>{if(!graph.has(a))graph.set(a,new Set());graph.get(a).add(b);};
  for(const [a,b] of edges){
   const ka=positionKey(a),kb=positionKey(b);
   if(ka===kb)continue;
   put(ka,kb);put(kb,ka);
  }
  const seen=new Set(), centers=new Map();
  for(const start of graph.keys()){
   if(seen.has(start))continue;
   const stack=[start],loop=[];seen.add(start);
   while(stack.length){
    const v=stack.pop();loop.push(v);
    for(const u of graph.get(v))if(!seen.has(u)){seen.add(u);stack.push(u);}
   }
   if(loop.length<3)continue;
   const xyz=[0,0,0];
   for(const key of loop) key.split('/').map(Number).forEach((x,j)=>xyz[j]+=x/1e5/loop.length);
   const id=piece.length;piece.push(group);positions.push(...xyz);normal.push(group===0?1:group===2?1:-1,0,0);tex.push(0,0);
   for(const key of loop)centers.set(key,id);
  }
  for(const [a,b] of edges){
   const ka=positionKey(a),kb=positionKey(b),id=centers.get(ka),key=[ka,kb].sort().join('|');
   if(id===undefined||ka===kb||id!==centers.get(kb)||edgeIds.has(key))continue;
   edgeIds.add(key);
   const center=piece.length;
   positions.push(...point(id));normal.push(...normal.slice(3*id,3*id+3));
   tex.push((tex[2*a]+tex[2*b])/2,(tex[2*a+1]+tex[2*b+1])/2);
   piece.push(group);tris.push(a,b,center);
  }
 }
 if(piece.length>65535)throw Error('Modelo do Titã excede o limite móvel.');
 return {p:new Float32Array(positions),n:new Float32Array(normal),uv:new Float32Array(tex),pieces:new Uint8Array(piece),idx:new Uint16Array(tris)};
}
