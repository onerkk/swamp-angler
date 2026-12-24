"""貼圖壓成 webp：顏色 2048、法線 1024。用法：textures.py <工作資料夾>"""
import sys,os;from PIL import Image
D=sys.argv[1].rstrip('/')+'/'
for k in('lake','reef'):
    for s,z,q in(('d',2048,80 if k=='lake' else 72),('n',1024,86 if k=='lake' else 78)):
        i=Image.open(D+k+'_'+s+'.png').convert('RGB');i=i.resize((z,z),Image.LANCZOS) if i.width!=z else i;i.save(D+k+'_'+s+'.webp',quality=q,method=6);print(k,s,z,os.path.getsize(D+k+'_'+s+'.webp')//1024,'KB')
