import bpy as b
s=b.context.scene
print('scenes',[(sc.name,len(sc.objects),sc.camera.name) for sc in b.data.scenes])
print('images',[(i.name,i.size[:],bool(i.packed_file)) for i in b.data.images if i.source=='FILE'])
print('materials',[(n,b.data.materials[n].node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value) for n in ['Rosso','Carbon','Slick']])
drs=b.data.objects['DRS • open angle']
drs['angle']=26.;drs.update_tag();b.context.view_layer.update()
print('angle',drs.rotation_euler.x,'children', [x.name for x in drs.children])
assert len(drs.children)==8 and sum(o.name.startswith('DRS_tip') for o in drs.children)==4
assert b.data.objects['DRS_lip'].parent==drs and abs(drs.location.y-2.746)<.0001
assert abs(drs.rotation_euler.x+.453785)<.0001
print('camera',s.camera.name)
print('parented',[(o.name,o.location[:],len(o.children)) for o in s.objects if o.type=='EMPTY'])
assert all(i.packed_file for i in b.data.images if i.source=='FILE')
assert len(b.data.collections['VQ-07 • 赛车'].children)==15
assert all(b.data.objects[name] in b.data.scenes['02 • Circuit'].objects[:] for name in ['FrontR','FrontL','RearR','RearL','DRS_flap'])
