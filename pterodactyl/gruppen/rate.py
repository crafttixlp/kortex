import re,sys
def l(p):
    r={}
    for z in open(p):
        m=re.match(r"(Kortex\d*) min (\d+) tode (\d+)",z)
        if m: r[m[1]]=(int(m[2]),int(m[3]),sum(int(x) for x in re.findall(r"_log': (\d+)",z.split('hergestellt')[0])))
    return r
S='/mnt/project-files/kortex/pterodactyl/server-stand/'
a=l(S+sys.argv[1]);b=l(S+sys.argv[2])
ks=[k for k in a if k in b and k!='Kortex10']; s=[sum(b[k][i]-a[k][i] for k in ks) for i in range(3)]
print(sys.argv[2],'min',s[0],'Tode/h %.1f Staemme/h %.1f'%(s[1]*60/s[0],s[2]*60/s[0]))
