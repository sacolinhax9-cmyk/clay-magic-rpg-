// Each packet groups a few original game assets; downloads share a cached
// promise and do not allocate GPU resources until their model is requested.
const groups={
 'boss-nature-v4':['golem','fornalha','matriarca','titan_mesh','titan_tex'],
 'boss-arcane-v4':['artesao','imperatriz','escriba','colosso'],
 'enemies-forest-v4':['magoRachado','magoTreino','errante','slime','ourico'],
 'enemies-biomes-v4a':['xama','porcelana','gargula'],
 'enemies-biomes-v4b':['fundido','brasa','sombra']
};
const keys=Object.fromEntries(Object.entries(groups).flatMap(([group,list])=>list.map(k=>[k,group])));
const packets=new Map();
export function decodeEnemyPack(buffer){
 const v=new DataView(buffer);if(v.byteLength<8||v.getUint32(0,false)!==0x434d5634)throw Error('Pacote Clay Magic inválido');
 const size=v.getUint32(4,true),start=8+size;if(start>v.byteLength)throw Error('Cabeçalho incompleto');
 const index=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,size)));
 for(const [k,[off,len]] of Object.entries(index))if(!Number.isInteger(off)||!Number.isInteger(len)||off<0||len<1||start+off+len>buffer.byteLength)throw Error('Modelo inválido: '+k);
 return {get(key){const row=index[key];if(!row)throw Error('Modelo ausente: '+key);return buffer.slice(start+row[0],start+row[0]+row[1]);},keys:Object.keys(index)};
}
export async function enemyAssetBuffer(key){
 const group=keys[key];if(!group)throw Error('Modelo desconhecido: '+key);
 if(!packets.has(group)){
  const promise=fetch(new URL((group.startsWith('boss-')?'../../chefes/assets/enemies-v4/':'../assets/enemies-v4/')+group+'.bin?v=tripo4',import.meta.url),{signal:AbortSignal.timeout(45000)})
   .then(r=>{if(!r.ok)throw Error('Pacote indisponível: '+group);return r.arrayBuffer();}).then(decodeEnemyPack);
  packets.set(group,promise);promise.catch(()=>packets.delete(group));
 }
 const pack=await packets.get(group);
 return pack.get(key);
}
export async function enemyAssetUrl(key,mime='model/gltf-binary'){
 return URL.createObjectURL(new Blob([await enemyAssetBuffer(key)],{type:mime}));
}
