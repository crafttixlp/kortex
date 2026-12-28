// Neugier-Versuch: 6 Raeume. Raum 0 Rauschen (nie lernbar), 1-4 lernbare Regeln mit verschiedener Schwierigkeit, 5 schon bekannt/trivial.
// Das Wesen waehlt je Schritt einen Raum und sagt dort das naechste Zeichen vorher. Ziel: moeglichst viel ueber ALLE lernbaren Raeume wissen.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <stdint.h>
#define R_ 24
#define KX 64
#define V 8
static uint64_t R;static double U(){R^=R<<13;R^=R>>7;R^=R<<17;return (R>>11)*(1.0/9007199254740992.0);}static int RI(int n){return U()*n;}
static int rule[R_][KX],size[R_]={64,8,16,32,64,1,1,1,1,1,1,64,64,64,64,64,64,64,64,64,64,64,64,64};
static double cnt[3][R_][KX][V],tot[3][R_][KX];
static double err(int m,int r,int x,int y){return 1-(cnt[m][r][x][y]+.125)/(tot[m][r][x]+1);}
int main(){int S=200,T=3000;const char*n[]={"Zufall","Vorhersagefehler","Uneinigkeit (3 Modelle)","Lernfortschritt","Lernfortschritt + 10% Zufall","Neues x Lernbarkeit"};
 printf("%-32s Wissen nach 500/1500/3000 | Zeit im Rauschraum | im trivialen Raum\n","");
 for(int v=0;v<6;v++){double K[3]={0},no=0,tr=0,K2=0;for(int s=0;s<S;s++){R=(s+1)*0x9E3779B97F4A7C15ull|1;for(int i=0;i<20;i++)U();memset(cnt,0,sizeof cnt);memset(tot,0,sizeof tot);
   for(int r=0;r<R_;r++)for(int x=0;x<KX;x++)rule[r][x]=RI(V);double nw[R_],le[R_],ln[R_];for(int r=0;r<R_;r++){nw[r]=1;le[r]=1;ln[r]=1;}double sc[R_],f[R_],sl[R_];for(int r=0;r<R_;r++){sc[r]=1;f[r]=sl[r]=.875;}
   for(int t=1;t<=T;t++){int r=0;if(v==0||(v==4&&U()<.1)||U()<.02)r=RI(R_);else{double b=-1;for(int i=0;i<R_;i++){double z=sc[i]+1e-6*U();if(z>b){b=z;r=i;}}}
     int x=RI(size[r]),y=(r==0||r>10)?RI(V):rule[r][x];double e=err(0,r,x,y);
     double dis=0;for(int k=0;k<V;k++){double p[3],m=0;for(int q=0;q<3;q++){p[q]=(cnt[q][r][x][k]+.125)/(tot[q][r][x]+1);m+=p[q]/3;}for(int q=0;q<3;q++)dis+=(p[q]-m)*(p[q]-m);}
     if(v==5){int neu=tot[0][r][x]==0;nw[r]+=.1*(neu-nw[r]);if(!neu){int b=0;for(int k=1;k<V;k++)if(cnt[0][r][x][k]>cnt[0][r][x][b])b=k;le[r]+=(b==y);ln[r]++;}double q=(le[r]/ln[r]-.125)/.875;if(q<0)q=0;sc[r]=nw[r]*q*q;}
 f[r]+=.1*(e-f[r]);sl[r]+=.02*(e-sl[r]);
     if(v==1)sc[r]+=.1*(e-sc[r]);if(v==2)sc[r]+=.1*(dis+ (tot[0][r][x]==0?.5:0)-sc[r]);if(v>=3){double lp=fabs(sl[r]-f[r]);sc[r]+=.1*(lp-sc[r]);}
     for(int q=0;q<3;q++)if(q==0||U()<.5){cnt[q][r][x][y]++;tot[q][r][x]++;}
     if(r==0||r>10)no++;if(r>=5&&r<=10)tr++;
     if(t==500||t==1500||t==3000){double a=0;for(int i=1;i<5;i++){double z=0;for(int j=0;j<size[i];j++)z+=1-err(0,i,j,rule[i][j]);a+=z/size[i]/4;}K[t==500?0:t==1500?1:2]+=a/S;if(t==3000)K2+=a*a/S;}}}
  printf("%-32s %.2f / %.2f / %.2f (+-%.3f)   | %3.0f%% | %3.0f%%\n",n[v],K[0],K[1],K[2],1.96*sqrt((K2-K[2]*K[2])/S),100*no/S/T,100*tr/S/T);}}
