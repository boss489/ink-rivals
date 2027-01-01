import type {Hero} from './roster'
import type {Intent,Rival} from './story'

// The second ink impression is a different school recorded on the same sheet.
// Each row selects both schools and a personal opening, not a random encounter.
export const volumes=[
 {name:'IV · 종이 나루',short:'나루',ending:'뱃사공이 물에 젖은 승선부를 펼쳤다. 지워진 칸마다 한 사람이 돌아왔다. 맨 아래 칸만 비어 있었다.'},
 {name:'V · 유리 숲',short:'유리숲',ending:'아이의 이름은 소리. 거울을 돌리자 아이가 서쪽 가마를 가리켰다. 입은 움직이는데 말소리가 들리지 않았다.'},
 {name:'VI · 불의 공방',short:'공방',ending:'가마에서 꺼낸 쇳물로 종을 다시 빚었다. 식어 가는 표면에 작은 손글씨가 떠올랐다. “엄마, 난 여기 있어.”'},
 {name:'VII · 거꾸로 선 종루',short:'종루',ending:'종이 울리자 골목마다 잊었던 목소리가 쏟아졌다. 그 틈에 한 여자의 목소리가 섞여 있었다. “다시 잠가. 물이 온다.”'},
 {name:'VIII · 잠긴 정원',short:'정원',ending:'수문 아래서 소리의 어머니 연지가 나타났다. 도시를 구하려고 딸의 이름을 수문에 새겼다고 털어놓았다.'},
 {name:'IX · 백지 법정',short:'법정',ending:'시민들이 백지에 한 획씩 보탰다. 새 수문을 만들 도면이 완성됐다. 이제 옛 문을 지키는 연지를 설득해야 한다.'},
 {name:'X · 첫 획의 바다',short:'첫 획',ending:'수천 개의 획이 파도를 갈랐다. 연지가 빈칸에 딸의 이름을 쓰자 작은 손이 붓을 덮었다. “마지막 획은 내가 쓸게.” 나루에 두 사람의 발자국이 나란히 찍혔다.'}
]

const schools={
 boot:['crane','연환 발차기','두 번째 발까지 막고 붙으세요.',['signature','back','advanceKick','wait','flurry','sweep']],
 clinch:['lock','허리 던지기','지상 잡기는 점프로 피하고 공중에서 잡히면 잡기로 푸세요.',['rush','reverseThrow','cover','signature','tripThrow','wait']],
 pole:['staff','장봉 거리전','봉 끝에서 물러나지 말고 앞+약으로 파고드세요.',['heavy','back','pair','signature','wait','retreatKick']],
 edge:['blade','엇갈린 칼날','교차 베기 두 타를 막고 잡으세요.',['heavy','retreatHook','back','flurry','wait','signature']],
 wing:['kite','상승 기류','도약할 때 ↓강으로 띄우세요.',['dive','back','airKick','signature','wait','rise']],
 shell:['titan','철갑 밀기','팔을 들어 올리면 막고 착지 후 반격하세요.',['cover','signature','wait','pierce','grab','heavy']],
 current:['reed','파도 밀기','멀리서 파동을 막은 뒤 돌진하세요.',['palm','back','heavy','cover','signature','wait']],
 fox:['swift','반격과 속공','반격 자세에는 잡기, 연타에는 가드.',['counter','slide','wait','flurry','back','signature']],
 river:['ink','하단 돌파','지면을 칠 때 ↓가드, 뛰어오르면 서서 가드.',['quake','cover','advanceKick','slide','wait','pair']],
} satisfies Record<string,[Hero,string,string,Intent[]]>
type School=keyof typeof schools
type Leaf=[string,string,string,string,School,School,Intent,Intent]
const leaves:Leaf[][]=[
 [
 ['모래','빈 배','봉인을 닫은 날, 빈 배가 도착했다. 사공은 승객의 발놀림만 기억한다.','먹물이 번지자 승객의 손이 노를 밀어 물결을 일으켰다.','boot','current','advanceKick','pair'],
 ['등화','꺼진 등불','나루의 등불을 켜자 젖은 종이 위로 두 겹의 그림자가 일어났다.','두 번째 그림자가 불을 끄려 든다. 얼굴을 보이고 싶지 않은 걸까.','pole','fox','back','heavy'],
 ['뚝심','사공의 매듭','“한 장에 두 사람 몫이야. 둘 다 이겨야 매듭이 풀려.”','매듭이 한 가닥 풀렸다. 그 아래서 붉은 발찌가 나온다.','clinch','boot','rush','grab'],
 ['자개','조개 속 글씨','조개 안쪽에 배표 번호가 새겨져 있다. 자개가 칼끝으로 번호를 긁어낸다.','숫자를 거꾸로 읽으니 아이가 배를 탄 날짜다.','edge','river','slide','signature'],
 ['가람','역류','물살이 거슬러 오른다. 가람은 아침마다 같은 빈 배를 떠나보냈다.','배는 강 하류에서 돌아온다. 강은 숲에서 시작하는데.','current','shell','palm','back'],
 ['갈매','돛 위의 편지','찢어진 돛에 편지가 걸렸다. “숲에서 내 얼굴을 찾아 줘.”','편지 뒷면에 나무를 두드리는 순서가 적혀 있다.','wing','pole','airKick','cover'],
 ['옹이','젖은 장부','창고지기 옹이가 장부를 품에 넣는다. 종이가 마르면 승객이 사라진다고 한다.','장부를 물에 담갔다. 잃어버린 이름들이 떠오른다.','shell','edge','cover','grab'],
 ['해일','마지막 뱃삯','“종이에 밴 몸짓을 풀어 봐. 돌아올 사람이 있다면 내가 노를 젓지.”','사공의 어깨에 작은 손 두 개가 얹힌다. “아저씨, 저도요.”','pole','clinch','signature','palm']
 ],[
 ['산새','거울 조각','유리 숲에서 주운 조각에 눈을 감은 아이가 비친다. 산새가 조각을 낚아챈다.','조각을 맞추자 아이가 실눈을 뜬다. 자는 척하고 있었다.','wing','edge','dive','wait'],
 ['비취','숨은 길','비취는 발자국을 지우며 달린다. 그 뒤로 아이의 맨발 자국이 보인다.','“쉿. 저 발자국을 따라가는 게 우리뿐인 줄 알아?”','fox','pole','rush','pair'],
 ['고드름','얼음 칼집','칼집에 아이의 키를 잰 눈금이 남았다. 어제 날짜에서 딱 멈췄다.','가장 오래된 눈금도 어제 잰 키와 똑같다.','edge','clinch','heavy','cover'],
 ['노루','갈림길','“오른쪽엔 어제, 왼쪽엔 오늘이 비쳐. 넌 어느 쪽을 믿어?”','두 길에 동시에 발을 디디자 숨어 있던 새 한 마리가 날아오른다.','boot','wing','retreatKick','slide'],
 ['결','나이테','결이 유리나무를 두드린다. 나이테 안에서 작은 북소리가 대답한다.','편지에 적힌 순서대로 두드렸다. 나무 한가운데 문이 열린다.','pole','river','quake','back'],
 ['수은','흐르는 초상','거울이 녹아 길을 덮는다. 수은의 얼굴 위로 아이의 눈이 스친다.','아이의 눈에 커다란 뿔 한 쌍이 비친다.','river','fox','slide','advanceKick'],
 ['나래','두 개의 그림자','한쪽 그림자는 아이를 찾고, 다른 쪽은 거울을 깨려 한다.','“둘 다 나야. 저 안에 갇혀 있는 게 내 동생이라면 넌 어쩌겠어?”','clinch','current','reverseThrow','heavy'],
 ['은록','숲의 눈','숲지기가 거울 앞에 섰다. “내가 비켜서면 저 아이도 날 잊을까?”','거울에 손을 대자 작은 손가락이 반대편에서 글자를 쓴다.','boot','edge','wheel','retreatKick']
 ],[
 ['숯돌','밤샘 불침번','공방 문을 두드리자 숯검정 묻은 손이 안으로 잡아끈다.','“조심해. 어제도 문밖에 서 있던 사람이 그림자만 두고 갔어.”','clinch','shell','tripThrow','cover'],
 ['유황','불씨 배달','“종을 녹이라는 주문이 왔어. 의뢰인 이름은 가려져 있고.”','검댕을 닦으니 의뢰인이 찍은 법정의 도장이 드러난다.','fox','boot','slide','back'],
 ['강철','빈 거푸집','거푸집에 아이의 손자국이 남았다. 주물공은 자기 손으로 덮어 버린다.','손자국에 물을 조금 부었다. 아이가 손을 오므린다.','shell','current','pierce','wait'],
 ['풀무','고른 숨','풀무질이 멎을 때마다 가마에서 자장가 한 소절이 새어 나온다.','자장가를 따라 부르자 높은 창문이 저절로 열린다.','current','wing','back','signature'],
 ['녹','붉은 가루','녹슨 칼로 주문서를 긁자 종루의 주소가 드러난다.','주소 끝에 층수가 적혀 있다. 지하 열세 층.','edge','pole','counter','pair'],
 ['단조','망치의 박자','대장장은 종을 깨는 박자와 살리는 박자가 한 박 차이라고 했다.','“망치를 내려놓을 때 한 번 더 울려. 그래야 속이 비어.”','river','clinch','quake','rush'],
 ['불티','마지막 연료','남은 장작은 하나. 불티가 그 위에 올라서서 가마 문을 닫았다.','불티가 장작을 뒤집는다. 아이가 그린 집 한 채가 보인다.','wing','fox','rise','dive'],
 ['무쇠손','가마를 열어라','“이 쇳물이 식으면 내 동료들이 새긴 목소리도 굳어 버려.”','“그럼 내가 틀을 잡을게. 자넨 딱 한 번만 쳐 줘.”','shell','river','smash','cover']
 ],[
 ['단청','뒤집힌 계단','종루 계단을 오를수록 거리가 머리 위로 멀어진다.','열세 번째 계단을 밟았다. 머리 위로 작은 집이 흔들린다.','boot','pole','sweep','airKick'],
 ['줄꾼','매달린 집','줄꾼이 발목에 밧줄을 건다. “한 집이라도 떨어지면 네가 받을 거야?”','줄을 붙잡자 한 집에서 식구들이 하나둘 걸어 나온다.','clinch','edge','grab','back'],
 ['바람손','풍경 소리','풍경마다 다른 이름이 울린다. 소리의 이름을 부를 차례에 바람이 멎는다.','작은 풍경 하나가 거꾸로 매달려 있다. 그 안에 깃털이 꽂혔다.','current','fox','heavy','palm'],
 ['청음','한 박 늦게','청음이 귀를 막았다. 조금 전 내 발소리가 이제야 계단을 오른다.','청음이 발을 구른다. 메아리가 한 번 더 울리기 전에 뛰어야 한다.','fox','clinch','counter','rush'],
 ['쇠종','금 간 종','종의 금을 따라 봉을 문지르자 물이 차오르는 소리가 났다.','물소리에 묻혀 있던 외침이 또렷해졌다. “정원으로 가!”','pole','shell','pair','retreatHook'],
 ['윤슬','빛의 틈','칼날에 비친 도시가 물속에 잠겨 있다. 윤슬은 그날을 기억한다.','“그날 물이 멎었을 때, 우리는 누가 문을 닫았는지 묻지 않았어.”','edge','boot','signature','back'],
 ['흰돌','추의 무게','추를 놓으면 종이 울린다. 흰돌은 열 해 동안 두 손으로 추를 받쳐 왔다.','추 아래 눌린 종잇장에는 홍수가 났던 날의 시각이 적혀 있다.','shell','wing','grab','signature'],
 ['까마귀','열세 번째 울림','“열두 번은 시각을 알리지. 마지막 한 번은 누가 울리는지 나도 몰라.”','종이 열두 번 울렸다. 까마귀가 제 부리로 종을 한 번 더 두드린다.','wing','current','meteor','back']
 ],[
 ['수련','젖은 씨앗','종소리가 가리킨 정원. 물 위로 떠오른 씨앗마다 소리의 이름이 적혔다.','씨앗이 터지자 아이가 한 번도 가 본 적 없는 집들이 피어났다.','river','edge','cover','quake'],
 ['개울','물밑 샛길','개울이 물을 가른다. 바닥에는 사람 키만 한 붓이 잠겨 있다.','붓대는 속이 비었다. 한쪽 끝을 귀에 대니 누군가 운다.','current','clinch','signature','wait'],
 ['두꺼비','돌다리 내기','“이 돌 하나가 집 한 채야. 함부로 딛지 마.”','돌을 한 칸 옮겼을 뿐인데 멀리서 기와가 쏟아지는 소리가 난다.','clinch','fox','pushThrow','sweep'],
 ['연밥','아홉 구멍','연밥의 봉이 구멍을 막자 아홉 물줄기가 하나로 합쳐진다.','“이젠 반대로 해 봐. 저 큰 물살을 아홉 갈래로.”','pole','boot','heavy','slide'],
 ['부들','굽은 둑','둑이 휘었다. 부들은 밀려드는 물을 발로 차서 돌려보낸다.','둑에 금이 가자 부들이 몸으로 막아 선다. “나 혼자서는 안 돼!”','boot','shell','back','advanceKick'],
 ['왜가리','물고기의 편지','왜가리가 물고기 입에서 쪽지를 꺼냈다. “수문 안에 사람이 있어요.”','종이는 안쪽만 젖어 있다. 물고기가 수문을 통과한 모양이다.','wing','river','airKick','rise'],
 ['창포','뿌리의 기억','수문을 감싼 뿌리를 베면 열 해 전의 홍수가 다시 시작된다.','칼끝으로 뿌리를 들췄다. 안쪽에서 사람 손목이 보인다.','edge','wing','cover','flurry'],
 ['큰뿌리','살아 있는 문','문지기의 두 팔이 수문에 묶여 있다. 매듭 안쪽에 누군가의 숨이 닿는다.','열 해 만에 처음으로 문지기가 손을 놓았다.','clinch','pole','rush','tripThrow']
 ],[
 ['사초','어머니의 청원','연지가 청원서를 내밀었다. 판결문에는 처음부터 딸의 이름이 적혀 있었다.','판결 날짜는 아이가 태어나기 전이다. 누가 이 이름을 먼저 알았을까.','fox','river','pair','slide'],
 ['벼루','마르지 않는 먹','“지워도 소용없어. 물이 마르기 전엔 같은 글자가 떠올라.”','먹에 소금을 섞었다. 오래전 지운 이름도 줄줄이 떠오른다.','shell','edge','heavy','pierce'],
 ['붓끝','증인의 자리','붓끝이 그린 원 안에서만 증언할 수 있다. 원은 자꾸 좁아진다.','원을 벗어난 증인이 입을 연다. 목소리 대신 먹물이 흘러내린다.','pole','current','retreatKick','pair'],
 ['자루','봉인된 증거','압수한 배표가 쏟아진다. 사라진 승객들은 모두 수문을 고치러 왔다.','배표마다 작은 설계도가 있다. 모으면 한 장이 될 것 같다.','clinch','wing','signature','pushThrow'],
 ['묵비','침묵의 대가','“말하면 내 이름도 지워진대.” 묵비가 발로 도면의 첫 선을 긋는다.','묵비가 발끝으로 선을 아홉 갈래로 나눈다. 방청석이 술렁인다.','boot','fox','flurry','back'],
 ['백로','공중 증언','지붕을 열자 도시가 한눈에 보인다. 물길을 여럿으로 나누면 어떨까.','“높은 동네부터 물을 받으면 낮은 집까지 닿는 데 시간이 걸려.”','wing','clinch','back','dive'],
 ['금척','단 하나의 선','금척은 도면을 반으로 가른다. “그 많은 물길을 누가 맡지?”','도면을 가른 자리에 방청석의 손들이 하나씩 포개진다.','edge','shell','retreatHook','heavy'],
 ['주심','빈 판결문','판사가 붓을 내려놓는다. “아이 하나 대신 여기 모인 모두의 서명을 받아 와.”','서명이 하나 모자란다. 판사 앞에 마지막 한 자리를 비워 뒀다.','river','boot','reel','advanceKick']
 ],[
 ['나침','첫 삽','배를 타고 옛 수문으로 간다. 나침이 바다에 첫 말뚝을 박는다.','도면을 바닷물에 띄웠다. 서명들이 제 길을 찾아 흩어진다.','pole','wing','palm','heavy'],
 ['파도','밀물 시각','밀물이 예정보다 빠르다. 파도가 노를 꺾고 앞을 막는다.','파도가 부러진 노를 건넨다. 손잡이에 사공의 매듭이 묶여 있다.','current','edge','back','palm'],
 ['섬돌','무너진 발판','섬돌은 마지막 발판 위에 홀로 남았다. 손을 내밀자 고개를 젓는다.','“손은 됐어. 그 노를 줘.” 섬돌이 발판에 홈을 파기 시작한다.','shell','pole','signature','quake'],
 ['물총새','푸른 신호','신호가 두 번이면 열고 세 번이면 닫는다. 세 번째 불꽃이 하늘을 가른다.','세 번째 불꽃은 유리 숲에 비친 잔상이었다. 지금 열어야 한다.','wing','boot','dive','advanceKick'],
 ['닻별','닻을 올릴 때','“배가 떠내려가도 좋아. 문이 열리면 내가 저쪽에서 잡을게.”','닻이 바닥에 닿았다. 이번엔 줄 끝에서 기다리던 손들이 함께 당긴다.','clinch','river','cover','reverseThrow'],
 ['잔물결','첫 물길','작은 물길 하나가 바다에 닿았다. 물살을 거슬러 소리의 웃음이 들린다.','한 줄기씩 아홉 물길이 열렸다. 옛 문만 굳게 닫힌 채다.','boot','current','signature','sweep'],
 ['흑비','남은 한 획','흑연이 남긴 먹물이 사람 모양을 이룬다. 처음 도장에서 만난 그림자와 눈빛이 같다.','검은 형체가 허물어진 자리에 나루에서 보았던 맨발 자국이 남았다.','fox','clinch','rush','counter'],
 ['연지','이름을 쓰는 손','“문을 열고도 그 애를 볼 수 없다면?” 연지는 붓 대신 낡은 칼을 들었다.','칼등에 새긴 작은 눈금들. 연지가 해마다 딸의 키를 짐작해 그은 선이다.','edge','clinch','pierce','retreatHook']
 ]
]

export const conditions={
 plain:'기본 대련',torrent:'양쪽 기 75로 시작',brittle:'가드 부담 1.5배',wind:'걸음 속도 +25%',
 focus:'반격 피해 +35%',close:'근접전 · 잡기 피해 +35%',sky:'공중 타격 피해 +40%',spring:'특수기 재사용 시간 절반',
}
export type Rule=keyof typeof conditions
const rules:Rule[]=['torrent','brittle','wind','focus','close','sky','spring']
export const objectives={
 trip:'하단 적중',lift:'상대 띄우기',throw:'잡기 성공',guard:'가드 성공',air:'공중 공격 적중',burst:'필살기 적중',chain:'3연타',counter:'카운터 적중'
}
export type Goal=keyof typeof objectives
export type Impression={hero:Hero,plan:Intent[],rule:Rule,label:string,hint:string}
export const powers={
 tide:'밀물 · 타격에 멀리 밀림',
 mirror:'반사 · 가드에 기 충전',
 kiln:'주철 · 강공격 준비 중 버팀',
 bell:'공명 · 공중 타격에 기 소모',
 root:'뿌리 · 잡기로 체력 회복',
 verdict:'판결 · 가드 부담 증가',
 flood:'범람 · 강공격 뒤 하단 쓸기'
}
export type Power=keyof typeof powers
export type Sheet={memoryLine:string,rounds:Impression[],goal:Goal,power?:Power}
const reversals:Intent[][]=[
 ['back','signature','advanceKick','wait','slide','heavy'],
 ['wheel','pair','back','signature','wait','dive'],
 ['smash','wait','signature','cover','quake','grab'],
 ['dive','rise','wait','meteor','back','airKick'],
 ['reel','reverseThrow','wait','rush','tripThrow','cover'],
 ['counter','wait','quake','advanceKick','cover','pierce'],
 ['heavy','back','signature','wait','flurry','slide','smash']
]
export const expanded:Rival[]=leaves.flatMap((arc,a)=>arc.map(([name,chapter,intro,memoryLine,school,echo,x,y],i)=>{
 const [hero,style,hint,moves]=schools[school], [shadow,copy,advice,memory]=schools[echo]
 const plan:Intent[]=[x,y,'wait',...moves]
 const boss=i===arc.length-1
 const phase=boss?reversals[a]:undefined
 const final:Intent[]=[moves[3],y,moves[0],'cover',x,moves[1],'wait',...moves.slice(4)]
 const rounds:Impression[]=[
  {hero,plan,rule:'plain',label:style,hint},
  {hero:shadow,plan:[...memory,y,'wait',x],rule:rules[(a+i)%7],label:'잔상 · '+copy,hint:advice},
  {hero,plan:final,rule:rules[(a+i+1+i%6)%7],label:'결전 · '+style,hint}
 ]
 return {name,chapter,intro,hero,style,hint,plan,phase,finale:boss?volumes[a].ending:undefined,
  stage:[1,0,2,1,0,2,0][a],reward:boss?180:55,gems:boss?15:3,
  hp:198+a*7+3*i+(boss?24:0),speed:[3.1,3.35,2.8,3.45,3,2.9,3.2,3.25][i],
  power:.78+a*.025+(boss?.05:0),charge:22-i,
  sheet:{memoryLine,rounds,power:boss?(Object.keys(powers) as Power[])[a]:undefined,goal:(Object.keys(objectives) as Goal[])[(i+a*3)%8]}}
}))

// One optional memory per new volume. Earning any seal in that volume
// reveals the other side of the scene after its ending.
export const letters=[
 '해일의 항해일지 — 배가 무거웠던 까닭을 알았다. 돌아온 사람들은 모두 누군가의 짐을 하나씩 더 들고 내렸다. 내 몫은 아이의 신발 한 짝이었다.',
 '은록의 거울 — 소리는 내 뿔이 나뭇가지인 줄 알고 리본을 묶었지. 오늘 거울에서 그 애가 사라졌다. 리본은 그대로다.',
 '무쇠손의 작업대 — 녀석은 매일 쇳조각을 하나씩 주워 갔다. 내 생일에 손바닥만 한 종을 주더군. 그날부터 내 작업대엔 종이 두 개다.',
 '까마귀의 둥지 — 열세 번째 울림은 내 부리에서 났다. 언젠가 소리가 길을 잃으면 그렇게 신호를 보내기로 했거든.',
 '큰뿌리의 나이테 — 연지가 내 팔에 줄을 감던 날, 나도 그 손목에 매듭 하나를 남겼다. 혼자서는 풀 수 없도록.',
 '주심의 붓 — 판결문을 쓴 손이 부끄러워 그동안 붓을 감췄다. 새 도면에는 내 이름부터 적었다. 제일 낮은 동네의 물길을 맡기로 했다.',
 '소리의 배표 — 사공 아저씨가 묻는다. 이번에도 혼자냐고. 엄마가 웃으며 신발 한 짝을 내놓았다. 아저씨가 짝을 맞춰 주셨다.'
]
