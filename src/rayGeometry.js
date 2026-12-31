import * as T from 'three';
import {MeshBVH,MeshBVHUniformStruct,CENTER} from 'three-mesh-bvh';

// The two sidewalls use the full atlas width. Their U coordinates go from
// 0 to 2, so RepeatWrapping repeats the artwork without interpolating a seam.
// The logo and small component labels have their own rows and clamped bounds.
function makeAtlas(batches){
  const width=4096,height=1024,rects=new Map(),logoRect=new T.Vector4();
  const maps=new Set(batches.map(b=>b.map).filter(Boolean));
  let atlas;
  if(!maps.size||typeof document==='undefined'){
    atlas=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);
    atlas.needsUpdate=true;
    return {atlas,rects,logoRect};
  }
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const context=canvas.getContext('2d');
  let x=0,y=0,row=0;
  for(const map of [...maps].sort((a,b)=>b.image.width-a.image.width)){
    const image=map.image;
    if(x+image.width>width){x=0;y+=row+2;row=0}
    if(y+image.height>height||image.width>width)throw new Error('Texture atlas overflow');
    context.drawImage(image,x,y);
    const u=map.wrapS===T.RepeatWrapping?0:.5;
    // CanvasTexture flips the canvas on upload. Sample inside texel centres
    // to prevent the edge of a neighbouring label from becoming visible.
    const rect=new T.Vector4(
      (x+u)/width,1-(y+image.height-.5)/height,
      (x+image.width-u)/width,1-(y+.5)/height
    );
    rects.set(map,rect);
    x+=image.width+2;
    row=Math.max(row,image.height);
  }
  const logo=batches.find(b=>b.type===2||b.type===3);
  if(logo)logoRect.copy(rects.get(logo.map));
  atlas=new T.CanvasTexture(canvas);
  atlas.colorSpace=T.SRGBColorSpace;
  atlas.wrapS=T.RepeatWrapping;
  atlas.generateMipmaps=false;atlas.minFilter=T.LinearFilter;
  return {atlas,rects,logoRect};
}

function transfer(mesh){
  return mesh.name==='Canyon / vector transfer'&&mesh.material.alphaMap&&
    mesh.geometry.attributes.position===mesh.parent?.geometry?.attributes.position;
}

// frames.js creates the wordmark as an ordered subset of the parent faces,
// with its own UVs. Give those triangles the logo material flag and leave
// every other triangle plain. Tracing two exactly coplanar meshes flickers.
function splitTransfer(mesh,mark){
  const indices=mesh.geometry.index.array,mask=mark.geometry.index.array;
  const plain=[];
  let j=0;
  for(let i=0;i<indices.length;i+=3){
    if(indices[i]===mask[j]&&indices[i+1]===mask[j+1]&&indices[i+2]===mask[j+2])j+=3;
    else plain.push(indices[i],indices[i+1],indices[i+2]);
  }
  return [plain,mask];
}

function visibleBatches(model){
  const batches=[];
  model.updateWorldMatrix(true,true);
  model.traverseVisible(mesh=>{
    if(!mesh.isMesh||transfer(mesh))return;
    const {attributes,index,groups,drawRange}=mesh.geometry;
    const n=index?.count??attributes.position.count;
    const instances=mesh.isInstancedMesh?mesh.count:1;
    if(!instances)return;
    const mark=mesh.children.find(o=>o.visible&&transfer(o)&&o.material.visible);
    function add(material,ids,first,count,label=null){
      if(!count)return;
      const paint=material.name.startsWith('01 ');
      const map=label?.material.alphaMap||material.map;
      const type=label?(paint?2:3):map?(material.transparent?4:1):0;
      const uv=label?.geometry.attributes.uv||attributes.uv;
      batches.push({mesh,material,paint,instances,ids,first,count,map,type,uv});
    }
    const spans=Array.isArray(mesh.material)?groups:[{start:0,count:n}];
    for(const group of spans){
      const material=Array.isArray(mesh.material)?mesh.material[group.materialIndex]:mesh.material;
      if(!material?.visible||material.transparent&&material.opacity===0)continue;
      const first=Math.max(drawRange.start,group.start);
      const end=Math.min(n,drawRange.start+drawRange.count,group.start+group.count);
      const count=Math.floor((end-first)/3)*3;
      if(count<3)continue;
      if(mark&&first===0&&count===n){
        const [plain,masked]=splitTransfer(mesh,mark);
        add(material,plain,0,plain.length);
        add(material,masked,0,masked.length,mark);
      }else add(material,index?.array,first,count);
    }
  });
  return batches;
}

function attributeTexture(edge){
  const texture=new T.DataTexture(new Float32Array(edge*edge*4),edge,edge,T.RGBAFormat,T.FloatType);
  texture.needsUpdate=true;
  return texture;
}

export function packBike(model){
  const batches=visibleBatches(model);
  let numVertices=0,numIndices=0;
  for(const batch of batches){
    numVertices+=batch.mesh.geometry.attributes.position.count*batch.instances;
    numIndices+=batch.count*batch.instances;
  }
  if(!numIndices)throw new Error('No visible bicycle triangles');
  const {atlas,rects,logoRect}=makeAtlas(batches);
  const edge=Math.ceil(Math.sqrt(numVertices));
  const normals=attributeTexture(edge),colors=attributeTexture(edge),surface=attributeTexture(edge);
  const ns=normals.image.data,cs=colors.image.data,ss=surface.image.data;
  const positions=new Float32Array(numVertices*3),indices=new Uint32Array(numIndices);
  const world=new T.Matrix4(),normalMatrix=new T.Matrix3(),point=new T.Vector3();
  const tint=new T.Color(),instanceColor=new T.Color();
  let vertex=0,offset=0;
  for(const {mesh,material,paint,instances,ids,first,count,map,type,uv} of batches){
    const {position,normal,color}=mesh.geometry.attributes;
    const rect=rects.get(map);
    for(let instance=0;instance<instances;instance++){
      tint.copy(material.color);
      if(mesh.isInstancedMesh){
        mesh.getMatrixAt(instance,world);
        world.premultiply(mesh.matrixWorld);
        if(mesh.instanceColor){
          mesh.getColorAt(instance,instanceColor);
          tint.multiply(instanceColor);
        }
      }else world.copy(mesh.matrixWorld);
      normalMatrix.getNormalMatrix(world);
      const reversed=world.determinant()<0;
      for(let i=first;i<first+count;i+=3){
        const a=ids?ids[i]:i,b=ids?ids[i+1]:i+1,c=ids?ids[i+2]:i+2;
        indices[offset++]=vertex+a;
        indices[offset++]=vertex+(reversed?c:b);
        indices[offset++]=vertex+(reversed?b:c);
      }
      for(let i=0;i<position.count;i++,vertex++){
        point.fromBufferAttribute(position,i).applyMatrix4(world).toArray(positions,3*vertex);
        const k=4*vertex;
        if(normal)point.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix).toArray(ns,k);
        ns[k+3]=material.metalness??0;
        cs[k]=tint.r;cs[k+1]=tint.g;cs[k+2]=tint.b;
        if(material.vertexColors&&color){
          cs[k]*=color.getX(i);cs[k+1]*=color.getY(i);cs[k+2]*=color.getZ(i);
        }
        cs[k+3]=material.roughness??.5;
        if(uv&&rect){
          ss[k]=rect.x+uv.getX(i)*(rect.z-rect.x);
          ss[k+1]=rect.y+uv.getY(i)*(rect.w-rect.y);
        }
        ss[k+2]=type;ss[k+3]=paint?1:0;
      }
    }
  }
  // MeshBVH reorders its index in place. Keep the raster model's geometry,
  // material groups and shared attributes untouched for subsequent edits.
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  geometry.setIndex(new T.BufferAttribute(indices,1));
  const tree=new MeshBVHUniformStruct();
  tree.updateFrom(new MeshBVH(geometry,{strategy:CENTER,maxDepth:38,maxLeafSize:6}));
  return {
    tree,normals,colors,surface,atlas,logoRect,triangles:numIndices/3,
    dispose(){
      tree.dispose();
      normals.dispose();colors.dispose();surface.dispose();atlas.dispose();
    }
  };
}
