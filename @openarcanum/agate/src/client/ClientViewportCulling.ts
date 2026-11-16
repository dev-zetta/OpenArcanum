// SPDX-License-Identifier: GPL-3.0-or-later
import type {Container, Rectangle} from 'pixi.js'
import PIXI from './libs/PIXI'
import IsoSprite from './isometric/Sprite'
import {canCullOriginalGroundSprite} from './Sprite'

interface Saved {readonly sprite:WeakRef<IsoSprite>;readonly cullable:IsoSprite['cullable'];readonly culled:IsoSprite['culled'];visit:object}
/** GPU submission only. Source visibility, picking, allocation and depth order
 * remain independent. Only exact original-ground Tile callbacks and finite leaf-art bounds are admitted. */
export default class ClientViewportCulling {
  #root:WeakRef<Container>|null=null
  #saved=new WeakMap<IsoSprite,Saved>()
  #active:Saved[]=[]
  #restore(sprite:IsoSprite,saved:Saved):void {
    if(!sprite.destroyed){sprite.cullable=saved.cullable;sprite.culled=saved.culled}
    this.#saved.delete(sprite)
  }
  clear():void {
    for(const saved of this.#active){const sprite=saved.sprite.deref();if(sprite)this.#restore(sprite,saved)}
    this.#active=[];this.#root=null;this.#saved=new WeakMap()
  }
  #bounded(node:Container):boolean {
    // Keep both certificate boundaries: unknown callbacks must fall back before
    // geometry reads, and those reads can invalidate an earlier admission.
    if(node.destroyed||node.boundsArea!=null||(node.onRender!==null&&(!(node instanceof IsoSprite)||!canCullOriginalGroundSprite(node))))return false
    const x=node.x,y=node.y,sx=node.scale.x,sy=node.scale.y,px=node.pivot.x,py=node.pivot.y,kx=node.skew.x,ky=node.skew.y,rotation=node.rotation
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(sx)||!Number.isFinite(sy)||!Number.isFinite(px)||!Number.isFinite(py)||!Number.isFinite(kx)||!Number.isFinite(ky)||!Number.isFinite(rotation))return false
    // Pixi getGlobalBounds includes geometry/masks but FilterEffect has no
    // addBounds. Unknown effects or expanded/explicit filter areas cannot use
    // its raw artwork bounds. Zero-padding filters have bounded output geometry.
    for(const effect of node.effects??[]){
      const row=effect as {pipe?:unknown;filterArea?:unknown;filters?:readonly {enabled?:boolean;padding?:unknown}[]}
      if(row.pipe!=='filter'||row.filterArea!=null||!Array.isArray(row.filters))return false
      for(const filter of row.filters)if(filter.enabled!==false&&filter.padding!==0)return false
    }
    return true
  }
  frame(root:Container|undefined,screen:Pick<Rectangle,'x'|'y'|'width'|'height'>):void {
    if(!root||root.destroyed||!root.visible||![screen.x,screen.y,screen.width,screen.height].every(Number.isFinite)||screen.width<=0||screen.height<=0){this.clear();return}
    if(this.#root?.deref()!==root){this.clear();this.#root=new WeakRef(root)}
    let ancestry=true,depth=0
    for(let node:Container|null=root.parent;node;node=node.parent){if(++depth>128||!this.#bounded(node)){ancestry=false;break}}
    // Membership in this traversal is separate from eligibility. Mark retained
    // records directly, keeping the weak owner without building a second set
    // or dereferencing every still-attached floor tile again at frame end.
    const visitToken={},next:Saved[]=[],view={x:screen.x-1,y:screen.y-1,width:screen.width+2,height:screen.height+2}
    const visit=(node:Container,allowed:boolean,level:number):void=>{
      const groundLeaf=node instanceof IsoSprite&&node.children.length===0
      allowed=allowed&&level<=128&&this.#bounded(node)
      if(groundLeaf){
        let saved=this.#saved.get(node)
        if(saved)saved.visit=visitToken
        if(!allowed||node.cullArea!=null||!canCullOriginalGroundSprite(node)){if(saved)this.#restore(node,saved);return}
        // Do not take over a caller's pre-existing independent culling state.
        if(!saved){if(node.cullable||node.culled)return;saved={sprite:new WeakRef(node),cullable:node.cullable,culled:node.culled,visit:visitToken};this.#saved.set(node,saved);this.#active.push(saved)}
        next.push(saved);node.cullable=true
        // Fresh transforms; the one-pixel conservative screen fringe retains
        // tangent geometry and intentionally submits at most an extra fringe.
        PIXI.Culler.shared.cull(node,view,false)
      }else if(level<=128)for(let index=0;index<node.children.length;index++)visit(node.children[index]!,allowed,level+1)
    }
    try{visit(root,ancestry,0)}catch(error){this.clear();throw error}
    for(const saved of this.#active)if(saved.visit!==visitToken){const sprite=saved.sprite.deref();if(sprite)this.#restore(sprite,saved)}
    this.#active=next
  }
}
