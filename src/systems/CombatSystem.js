import {depthAt} from '../terrain/waterBodies.js';
import * as THREE from 'three';
import { createEnemy } from '../actors/createCharacter.js';

export class CombatSystem {
  constructor(scene, definitions, ui, onReward, onPlayerHit, sampleGround, collision) {
    this.scene = scene;this.collision=collision;
    this.ui = ui;
    this.onReward = onReward;
    this.onPlayerHit = onPlayerHit;
    this.sampleGround = sampleGround;
    this.damageMultiplier = 1;
    this.hitThisSwing = new Set();
    this.lastAttackId = 0;
    this.enemies = definitions.map(definition => {
      const root = createEnemy(definition.kind);
      root.position.set(definition.x, sampleGround(definition.x,definition.z), definition.z);
      root.userData.definition = definition;
      root.userData.health = definition.health;
      root.userData.cooldown = .65 + Math.random() * .6;
      root.userData.windup = 0;
      root.userData.alert = false;
      root.userData.home = { x: definition.x, z: definition.z };
      root.userData.dead = false;
      root.visible=!definition.night;scene.add(root);collision.body(root,.33,['wolf','boar','slime'].includes(definition.kind)?1.05:1.7);
      return root;
    });
  }

  disengage(enemy) {
    const data = enemy.userData;
    data.alert = false; data.returning = true; data.windup = 0; data.cooldown = 1;
    enemy.scale.setScalar(1);
  }

  // Called when the player falls: every living enemy forgets them and heads home.
  resetAggro() {
    for (const enemy of this.enemies) if (!enemy.userData.dead) this.disengage(enemy);
  }

  update(dt, player, attackTime, heavy) {
    const p = player.position;
    const attacking = attackTime > 0;
    if (attacking && player.userData.attackId !== this.lastAttackId) {
      this.hitThisSwing.clear();
      this.lastAttackId = player.userData.attackId;
    }

    for (const enemy of this.enemies) {
      const data = enemy.userData;
      const definition = data.definition;
      if(Math.max(Math.abs(enemy.position.x-p.x),Math.abs(enemy.position.z-p.z))>220){data.alert=false;continue}
      if(definition.night&&!data.dead){enemy.visible=!!this.night;if(!enemy.visible){data.alert=false;data.windup=0;data.cooldown=1;continue}}
      if(data.dead){
        if(enemy.parent){data.dying-=dt;data.animate?.('death',dt,player);for(const mat of data.fadeMaterials)mat.opacity=Math.max(0,data.dying/.7);if(data.dying<=0){this.scene.remove(enemy);data.fadeMaterials.forEach(m=>m.dispose())}}
        continue;
      }

      const dx = p.x - enemy.position.x;
      const dz = p.z - enemy.position.z;
      const distance = Math.hypot(dx, dz);
      const withinReach=Math.abs(p.y-enemy.position.y)<1.75;
      const support=this.collision.floor(enemy.position,.3);if(support)enemy.position.y=Math.max(support.point.y,enemy.position.y-dt*8);
      const strikeRange = definition.kind === 'wolf' ? 1.35 : 1.75;
      // Leash: give up when dragged too far from home or when the player outruns it, then walk back and recover.
      const homeDx=data.home.x-enemy.position.x, homeDz=data.home.z-enemy.position.z, homeDistance=Math.hypot(homeDx,homeDz);
      const leash=Math.max(14,definition.aggro*1.8);
      if(data.alert&&(homeDistance>leash||distance>definition.aggro*2.2))this.disengage(enemy);
      if(data.returning&&homeDistance<1){data.returning=false;data.health=definition.health;}
      if (!data.returning && distance < definition.aggro) data.alert = true;

      const chasing=data.alert&&distance>strikeRange*.9;
      const tx=data.returning?homeDx:dx, tz=data.returning?homeDz:dz, td=data.returning?homeDistance:distance;
      const wanted=chasing?definition.speed:data.returning?definition.speed*1.3:0;
      data.vx=THREE.MathUtils.damp(data.vx||0,tx/(td||1)*wanted,10,dt);
      data.vz=THREE.MathUtils.damp(data.vz||0,tz/(td||1)*wanted,10,dt);
      if(Math.hypot(data.vx,data.vz)>.025){
        if(depthAt(enemy.position.x+data.vx*dt,enemy.position.z+data.vz*dt)<1.1||this.collision.floor(enemy.position,.3)?.point.y>0)
          this.collision.move(enemy,data.vx*dt,data.vz*dt,dt);
        const angle=Math.atan2(tx,tz)-enemy.rotation.y;data.turnIntent=Math.atan2(Math.sin(angle),Math.cos(angle));
        enemy.rotation.y+=data.turnIntent*(1-Math.exp(-8*dt));
      }

      data.hurt=Math.max(0,(data.hurt||0)-dt);
      data.animate?.(data.hurt?'hurt':data.windup>0?'combo1':(data.alert&&distance>strikeRange)||data.returning?'run':'idle',dt,player);
      data.cooldown -= dt;
      if (withinReach && data.alert && distance <= strikeRange && data.windup <= 0 && data.cooldown <= 0) {
        data.windup = definition.kind === 'wolf' ? .38 : .58;
        data.cooldown = 99;
        this.ui.toast(`${definition.name} winds up · move or counter`);
      }
      if (data.windup > 0) {
        data.windup -= dt;
        const tell = 1 + Math.sin(performance.now() / 45) * .08;
        enemy.scale.setScalar(tell);
        if (data.windup <= 0) {
          enemy.scale.setScalar(1);
          const currentDistance = Math.hypot(p.x - enemy.position.x, p.z - enemy.position.z);
          if (withinReach && currentDistance <= strikeRange * 1.08) {
            this.onPlayerHit(definition.damage);
            this.ui.toast(`${definition.name} hits for ${definition.damage}`);
          } else {
            this.ui.toast(`${definition.name} misses · punish the recovery`);
          }
          data.cooldown = definition.kind === 'wolf' ? 1.15 : 1.55;
        }
      }

      if (!withinReach || !attacking || distance > (heavy ? 3.6 : 2.8) || this.hitThisSwing.has(enemy)) continue;
      const facing = new THREE.Vector3(Math.sin(player.rotation.y), 0, Math.cos(player.rotation.y));
      const toEnemy = new THREE.Vector3(enemy.position.x - p.x, 0, enemy.position.z - p.z).normalize();
      if (facing.dot(toEnemy) <= -.05) continue;

      this.hitThisSwing.add(enemy);
      const comboDamage = [24, 27, 32][(player.userData.comboStep || 1) - 1];
      const damage=(heavy?44:comboDamage)*this.damageMultiplier;
      data.health-=damage;data.hurt=.26;
      this.collision.move(enemy,toEnemy.x*(heavy?.62:.26),toEnemy.z*(heavy?.62:.26),dt);
      this.onImpact?.(enemy,damage,heavy);
      this.ui.enemyHealth(data.health, definition.health, definition.name);
      this.ui.toast(data.health <= 0
        ? `${definition.name} defeated`
        : `${heavy ? 'Heavy' : 'Sword'} strike · ${definition.name}`);
      if (data.health <= 0) {
        data.dead = true;
        data.dying=.7;
        const materials=new Map();
        function fadeMaterial(base){
          if(!materials.has(base)){const copy=base.clone();copy.transparent=true;materials.set(base,copy)}
          return materials.get(base);
        }
        enemy.traverse(mesh=>{if(mesh.isMesh)mesh.material=Array.isArray(mesh.material)?mesh.material.map(fadeMaterial):fadeMaterial(mesh.material)});
        data.fadeMaterials=[...materials.values()];this.onReward(enemy);
        if (definition.kind === 'guardian') this.ui.onGuardianDefeated?.();
      }
    }
  }
}
