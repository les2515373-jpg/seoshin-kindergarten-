# 부모교육자료 틀 (부모 1~8, A4 794x1123, 3~5차 가정통신문과 같은 색·글꼴). 쓰는 법: python3 parent_edu.py 나올파일.json
import json,sys
G='#1F7A53';PK='#F6A9C8';Y='#FFD447';B='#5B92E5';O='#F2643F';CR='#FFF1D6';BR='#7A4E2D';INK='#2A2622'
PEN="font-family: 'Nanum Pen Script', 'Pretendard', cursive"
SCR="font-family: 'Playfair Display', Georgia, serif; font-style: italic; font-weight: 600"
HL=lambda c='#FFE7A8':f"background: linear-gradient(transparent 52%, {c} 52%); font-weight: 600"
STAR=lambda s,c:f'<svg aria-hidden="true" width="{s}" height="{s}" viewBox="0 0 40 40"><path d="M20 2 C21 14 26 19 38 20 C26 21 21 26 20 38 C19 26 14 21 2 20 C14 19 19 14 20 2 Z" fill="{c}"></path></svg>'
def page(bg,border,inner):
    return (f'<div style="width: 794px; height: 1123px; box-sizing: border-box; background: {bg}; border: 7px solid {border}; font-family: \'Pretendard\', \'Noto Sans KR\', sans-serif; color: {INK}; display: flex; flex-direction: column; overflow: hidden; word-break: keep-all">'+inner+'</div>')
def foot(bg,fg='#FFFFFF'):
    return (f'<div style="margin-top: auto; background: {bg}; color: {fg}; padding: 8px 40px; display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; font-weight: 600">'
            f'<span style="font-weight: 700; font-size: 12.5px">전주시립 서신어린이집 · 부모교육자료</span><span>부모님은 양육의 동반자예요 · 063-251-5373</span></div>')
def src(c='#6A625A'):
    return f'<p style="margin: 0; font-size: 11.5px; line-height: 17px; color: {c}">참고한 자료: [확인한 책이나 기관 이름만 적어요. 없으면 이 줄을 지워요]</p>'
def head(bg,fg,script,title,sub):
    return (f'<div style="position: relative; box-sizing: border-box; background: {bg}; padding: 24px 40px 20px; overflow: hidden">'
            f'<div style="position: absolute; right: 44px; top: 18px">{STAR(22,fg)}</div>'
            f'<div style="{SCR}; font-size: 40px; line-height: 46px; color: {fg}">{script}</div>'
            f'<div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 4px; gap: 16px"><span style="font-size: 38px; line-height: 44px; font-weight: 700; letter-spacing: -0.03em; color: {fg}">{title}</span>'
            f'<span style="{PEN}; font-size: 23px; line-height: 26px; color: {fg}; text-align: right; flex: none">{sub}</span></div></div>')
BODY="font-size: 13.5px; line-height: 22px"
def h3(t,c=G):
    return f'<div style="font-size: 20px; line-height: 26px; font-weight: 700; letter-spacing: -0.03em; color: {c}">{t}</div>'
def step(n,c,t,d):
    return (f'<div style="display: flex; gap: 12px; align-items: flex-start"><span style="flex: 0 0 34px; height: 34px; border-radius: 10px; background: {c}; font-size: 17px; font-weight: 700; display: flex; align-items: center; justify-content: center">{n}</span>'
            f'<div style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 16px; line-height: 22px; font-weight: 700">{t}</span><span style="{BODY}">{d}</span></div></div>')
def bubble(t,bg='#F3F5F1'):
    return f'<div style="background: {bg}; border-radius: 18px 18px 18px 4px; padding: 13px 16px; font-size: 15px; line-height: 23px; font-weight: 600">{t}</div>'
D=[]
# 50 그린 배움 노트
D.append((50,'부모 배움 노트 · 서신 그린',page('#FFFDF7','#F2C77A',
 head(G,CR,'Parent Note','부모 배움 노트','[0월 0주] 가정통신문 2쪽<br>제 [00]호')+
 f'<div style="padding: 22px 40px 0; display: flex; flex-direction: column; gap: 16px">'
 f'<div style="align-self: flex-start; background: #FFE7A8; {PEN}; font-size: 26px; line-height: 30px; padding: 2px 12px; color: {G}">이번 주 주제 · [예) 아이가 "싫어!"라고 할 때]</div>'
 f'<div style="background: {G}; border-radius: 20px; padding: 22px 26px; color: #FFFFFF; font-size: 26px; line-height: 36px; font-weight: 700; letter-spacing: -0.03em">[이번 주 꼭 기억할 핵심 한 문장을 크게 넣는 자리]</div>'
 f'<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px">'
 f'<div style="display: flex; flex-direction: column; gap: 8px">{h3("왜 그럴까요?")}<span style="{BODY}">[영유아 발달 관점에서 행동의 이유를 대여섯 줄로 쉽게 풀어 써요. 전문 용어는 쉬운 말로 바꾸고, 부모님 탓으로 들리지 않게 적어요.] <span style="{HL()}">가장 중요한 한 문장은 이렇게 형광펜으로 강조해요.</span></span>'
 f'{h3("서신에서는 이렇게 해요")}<span style="{BODY}">[어린이집에서 같은 상황을 어떻게 돕고 있는지 서너 줄로 적어요. 가정과 같은 말을 쓰면 아이가 덜 헷갈려요.]</span></div>'
 f'<div style="display: flex; flex-direction: column; gap: 12px">{h3("이렇게 해 보세요")}'
 +step(1,Y,'[첫 번째 실천 제목]','[바로 해 볼 수 있는 방법을 두 줄 안으로]')+step(2,PK,'[두 번째 실천 제목]','[바로 해 볼 수 있는 방법을 두 줄 안으로]')+step(3,'#A9C8F2','[세 번째 실천 제목]','[바로 해 볼 수 있는 방법을 두 줄 안으로]')+
 '</div></div>'
 f'<div style="display: flex; flex-direction: column; gap: 10px">{h3("오늘 저녁 해 볼 말")}<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px">'+bubble('"[아이 마음을 읽어 주는 한마디]"')+bubble('"[스스로 고르게 돕는 한마디]"')+'</div></div>'
 f'<div style="border-top: 1.5px dashed {G}; padding-top: 10px; display: flex; flex-direction: column; gap: 4px"><span style="{PEN}; font-size: 26px; line-height: 28px; color: {G}">함께 나누고 싶은 이야기</span><span style="{BODY}">[집에서 해 보신 이야기를 알림장으로 들려주세요 같은 다정한 마무리 두 줄]</span>{src()}</div>'
 '</div>'+foot(G))))
# 51 크림 Q&A
qa=lambda q,a,c: (f'<div style="display: flex; flex-direction: column; gap: 6px; background: #FFFFFF; border-radius: 16px; padding: 14px 18px; border: 2px solid {c}">'
 f'<div style="display: flex; gap: 10px; align-items: baseline"><span style="{SCR}; font-size: 26px; color: {c}">Q.</span><span style="font-size: 17px; line-height: 24px; font-weight: 700">{q}</span></div>'
 f'<div style="display: flex; gap: 10px; align-items: baseline"><span style="{SCR}; font-size: 26px; color: {G}">A.</span><span style="{BODY}">{a}</span></div></div>')
D.append((51,'부모님이 물어보셨어요 · 크림 Q&A',page('#FBF4E6','#E8D3AE',
 head('#FBF4E6',G,'Ask &amp; Answer','부모님이 물어보셨어요','[0월 0주] 부모교육자료<br>상담·알림장 질문 모음')+
 f'<div style="padding: 6px 40px 0; display: flex; flex-direction: column; gap: 14px">'
 f'<div style="height: 6px; border-top: 1.5px solid {G}; border-bottom: 1.5px solid {G}"></div>'
 f'<span style="{BODY}">[이번 달 상담과 알림장에서 여러 가정이 비슷하게 물어보신 질문을 모았어요. 이름은 빼고, 질문은 부모님 말투 그대로 짧게 적어요.]</span>'
 +qa('[첫 번째 질문, 예) 집에서는 밥을 잘 안 먹어요]','[발달 관점의 이유 한두 줄, 집에서 해 볼 방법 두세 줄. 단정하는 말보다 "이렇게 해 보시면 좋아요"처럼 권하는 말로 적어요.]',O)
 +qa('[두 번째 질문]','[답변 네다섯 줄]',B)
 +qa('[세 번째 질문]','[답변 네다섯 줄]',PK)
 +qa('[네 번째 질문]','[답변 네다섯 줄]',Y)+
 f'<div style="background: {G}; color: #FFFFFF; border-radius: 16px; padding: 14px 18px; display: flex; gap: 12px; align-items: center">{STAR(26,PK)}<span style="font-size: 15px; line-height: 23px; font-weight: 600">[더 궁금한 점은 담임 선생님이나 원장에게 편하게 물어 주세요 같은 안내 한 줄]</span></div>'
 +src()+'</div>'+foot(G))))
# 52 핑크 집에서 해 보는 놀이
play=lambda n,c,t,d:(f'<div style="background: #FFFFFF; border-radius: 18px; padding: 14px 16px; display: flex; flex-direction: column; gap: 6px; border-top: 8px solid {c}">'
 f'<div style="display: flex; align-items: center; gap: 8px"><span style="width: 22px; height: 22px; border: 2.5px solid {INK}; border-radius: 6px; flex: none"></span><span style="font-size: 17px; line-height: 23px; font-weight: 700">{t}</span></div>'
 f'<span style="{BODY}">{d}</span><span style="{PEN}; font-size: 20px; line-height: 22px; color: #9A7A86">준비물 · [집에 있는 것으로]</span></div>')
D.append((52,'집에서 해 보는 놀이 · 핑크 체크',page('#FDEEF4','#F6A9C8',
 head(PK,INK,'Play at Home','집에서 해 보는 놀이','[0월 0주] 부모교육자료<br>주말에 하나씩 해 봐요')+
 f'<div style="padding: 20px 40px 0; display: flex; flex-direction: column; gap: 14px">'
 f'<div style="display: flex; gap: 14px; align-items: center"><span style="{PEN}; font-size: 30px; line-height: 32px; color: {G}">이번 주 교실에서는</span><span style="{BODY}; flex: 1">[이번 주 교실에서 아이들이 푹 빠진 놀이를 두세 줄로 소개해요. 집에서 이어 놀면 아이가 신나서 이야기해 줄 거예요.]</span></div>'
 f'<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px">'
 +play(1,G,'[놀이 1 이름]','[어떻게 노는지 세 줄. 아이가 이끌고 어른은 따라가요.]')+play(2,B,'[놀이 2 이름]','[어떻게 노는지 세 줄]')+play(3,O,'[놀이 3 이름]','[어떻게 노는지 세 줄]')+play(4,Y,'[놀이 4 이름]','[어떻게 노는지 세 줄]')+
 '</div>'
 f'<div style="background: #FFFFFF; border-radius: 18px; padding: 14px 18px; display: flex; flex-direction: column; gap: 6px">{h3("놀이할 때 이것만 기억해요")}'
 f'<span style="{BODY}">· [결과보다 과정을 함께 즐겨요 같은 마음가짐 한 줄]<br>· [안전을 위해 지켜 주실 점 한 줄]<br>· [아이가 먼저 그만하자고 하면 멈춰도 괜찮아요 같은 한 줄]</span></div>'
 f'<div style="border: 2px dashed {G}; border-radius: 18px; padding: 12px 18px; display: flex; flex-direction: column; gap: 2px"><span style="{PEN}; font-size: 26px; line-height: 28px; color: {G}">우리 집 놀이 한 줄 기록</span><span style="font-size: 13px; line-height: 34px; color: #9A8F86; border-bottom: 1px solid #D9CFC4">&nbsp;</span><span style="font-size: 13px; line-height: 34px; color: #9A8F86; border-bottom: 1px solid #D9CFC4">&nbsp;</span></div>'
 +src()+'</div>'+foot(G))))
# 53 연령별 세 칸
age=lambda c,t,s,d:(f'<div style="display: flex; flex-direction: column; gap: 8px; background: #FFFFFF; border-radius: 18px; padding: 16px 16px 18px; border: 2px solid {c}">'
 f'<span style="align-self: flex-start; background: {c}; color: #FFFFFF; font-size: 15px; font-weight: 700; padding: 3px 12px; border-radius: 999px">{t}</span>'
 f'<span style="font-size: 17px; line-height: 24px; font-weight: 700">{s}</span><span style="{BODY}">{d}</span></div>')
D.append((53,'나이마다 달라요 · 연령별 세 칸',page('#FFFDF7','#A9C8F2',
 head(B,'#FFFFFF','Growing Together','나이마다 달라요','[0월 0주] 부모교육자료<br>주제 · [예) 스스로 옷 입기]')+
 f'<div style="padding: 22px 40px 0; display: flex; flex-direction: column; gap: 16px">'
 f'<div style="display: flex; flex-direction: column; gap: 6px">{h3("[이번 주 주제를 한 문장으로]",B)}<span style="{BODY}">[같은 주제라도 나이에 따라 아이가 할 수 있는 것과 어른이 도울 것이 달라요. 이 주제를 고른 까닭을 두세 줄로 적어요.] <span style="{HL("#D6E4FA")}">아이마다 속도가 달라요. 다른 아이와 견주지 않아요.</span></span></div>'
 f'<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px">'
 +age(G,'영아 (0~1세)','[이 시기 아이 모습]','[이 시기에 흔히 보이는 모습 두세 줄]<br><br><b>이렇게 도와요</b><br>[어른이 해 줄 일 서너 줄]')
 +age(O,'영아 (2세)','[이 시기 아이 모습]','[이 시기에 흔히 보이는 모습 두세 줄]<br><br><b>이렇게 도와요</b><br>[어른이 해 줄 일 서너 줄]')
 +age(B,'유아 (3~5세)','[이 시기 아이 모습]','[이 시기에 흔히 보이는 모습 두세 줄]<br><br><b>이렇게 도와요</b><br>[어른이 해 줄 일 서너 줄]')+
 '</div>'
 f'<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px">'
 f'<div style="background: #EEF4FD; border-radius: 18px; padding: 14px 18px; display: flex; flex-direction: column; gap: 6px">{h3("이런 말이 도움이 돼요",B)}<span style="{BODY}">"[해 볼 말 하나]"<br>"[해 볼 말 둘]"</span></div>'
 f'<div style="background: #FFF3EE; border-radius: 18px; padding: 14px 18px; display: flex; flex-direction: column; gap: 6px">{h3("이럴 땐 상담해요",O)}<span style="{BODY}">[걱정되는 모습이 이어질 때 담임 선생님과 함께 살펴보자는 안내 두세 줄]</span></div></div>'
 +src()+'</div>'+foot(B))))
# 54 그림책 함께 읽기
book=lambda c,t:(f'<div style="display: flex; gap: 16px; background: #FFFFFF; border-radius: 18px; padding: 16px"><div style="flex: 0 0 120px; height: 160px; border-radius: 6px 14px 14px 6px; background: {c}; display: flex; align-items: center; justify-content: center; text-align: center; padding: 10px; box-sizing: border-box; {PEN}; font-size: 24px; line-height: 26px; color: {INK}">{t}</div>'
 f'<div style="display: flex; flex-direction: column; gap: 6px"><span style="font-size: 17px; line-height: 23px; font-weight: 700">[책 제목] · [글쓴이]</span><span style="{BODY}">[어떤 이야기인지 두세 줄. 줄거리를 다 말하지 않아요.]</span>'
 f'<span style="font-size: 14px; line-height: 21px; font-weight: 700; color: {G}">읽고 나서 물어봐요</span><span style="{BODY}">"[정답이 없는 질문 하나]"<br>"[아이 경험과 잇는 질문 하나]"</span></div></div>')
D.append((54,'그림책 함께 읽기 · 책장',page('#FFFDF7','#C9A27A',
 head('#7A4E2D',CR,'Story Time','그림책 함께 읽기','[0월 0주] 부모교육자료<br>이번 주 서신 책장')+
 f'<div style="padding: 22px 40px 0; display: flex; flex-direction: column; gap: 14px">'
 f'<span style="{BODY}">[이번 주 교실에서 아이들과 읽은 그림책, 집에서 함께 읽으면 좋은 그림책을 소개해요. 왜 골랐는지 두세 줄로 적어요.]</span>'
 +book('#FFE7A8','[책 1]')+book('#D6EBDF','[책 2]')+
 f'<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px">'
 f'<div style="background: #F6EFE6; border-radius: 18px; padding: 14px 18px; display: flex; flex-direction: column; gap: 6px">{h3("함께 읽을 때 이렇게",BR)}<span style="{BODY}">· [아이가 책장을 넘기게 해요 같은 팁]<br>· [그림을 오래 보도록 기다려요 같은 팁]<br>· [같은 책을 또 읽어 달라고 하면 기쁘게 같은 팁]</span></div>'
 f'<div style="background: #F6EFE6; border-radius: 18px; padding: 14px 18px; display: flex; flex-direction: column; gap: 6px">{h3("서신 책 빌리기",BR)}<span style="{BODY}">[원에서 책을 빌려 가는 방법이나 도서 나눔 소식을 적어요. 없으면 다른 안내로 바꿔요.]</span></div></div>'
 +src()+'</div>'+foot('#7A4E2D'))))
# 55 계절 생활과 건강
tile=lambda c,t,d:(f'<div style="background: {c}; border-radius: 18px; padding: 16px 18px; display: flex; flex-direction: column; gap: 6px"><span style="font-size: 18px; line-height: 24px; font-weight: 700">{t}</span><span style="{BODY}">{d}</span></div>')
D.append((55,'계절 생활과 건강 · 네 칸 카드',page('#FFFFFF','#BFE0CF',
 head('#E9F4EE',G,'Season &amp; Health','계절 생활과 건강','[0월] 부모교육자료<br>[계절] 우리 아이 생활 안내')+
 f'<div style="padding: 22px 40px 0; display: flex; flex-direction: column; gap: 14px">'
 f'<div style="background: {G}; color: #FFFFFF; border-radius: 20px; padding: 20px 24px; font-size: 24px; line-height: 34px; font-weight: 700; letter-spacing: -0.03em">[이번 계절 꼭 챙길 생활 습관 한 문장]</div>'
 f'<span style="{BODY}">[계절이 바뀌며 아이들 생활에서 달라지는 점을 두세 줄로 적어요. 의학적인 판단이 필요한 내용은 "병원에 물어보세요"로 안내해요.]</span>'
 f'<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px">'
 +tile('#FFF3C9','옷차림','[계절에 맞는 옷차림 안내 서너 줄]')+tile('#FDE3EC','먹거리','[계절 음식, 물 마시기 같은 안내 서너 줄]')+tile('#E3EDFB','잠과 쉼','[잠자리 습관 안내 서너 줄]')+tile('#FFE6DD','손 씻기·위생','[위생 습관 안내 서너 줄]')+
 '</div>'
 f'<div style="border: 2px solid {O}; border-radius: 18px; padding: 14px 18px; display: flex; gap: 14px; align-items: flex-start"><span style="flex: none; background: {O}; color: #FFFFFF; font-size: 15px; font-weight: 700; padding: 4px 12px; border-radius: 999px">원에 알려 주세요</span><span style="{BODY}">[아이가 아플 때 등원 전에 알려 주실 일, 약을 맡기실 때 필요한 서류처럼 원 운영 기준을 적어요. 기준은 원의 안내문과 같은지 확인해요.]</span></div>'
 +src()+'</div>'+foot(G))))
# 56 교실 놀이 → 집 놀이 두 갈래
D.append((56,'교실 놀이에서 집 놀이로 · 두 갈래',page('#FFFDF7','#F2C77A',
 head(O,'#FFFFFF','From Class to Home','교실 놀이에서 집 놀이로','[0월 0주] 부모교육자료<br>[반 이름] 놀이 이야기')+
 f'<div style="padding: 22px 40px 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 24px">'
 f'<div style="display: flex; flex-direction: column; gap: 10px; padding-right: 20px; border-right: 2px dashed {O}">'
 f'<span style="{PEN}; font-size: 30px; line-height: 32px; color: {O}">교실에서는</span>'
 f'<div style="background: #F3F5F1; border-radius: 14px; height: 170px; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 13px; color: #8A817A; padding: 10px">[놀이 사진 자리: 인쇄한 뒤 붙이거나<br>이 칸을 지우고 글로 채워요]</div>'
 f'{h3("[놀이 이름]",O)}<span style="{BODY}">[아이들이 무엇에 관심을 가졌고, 어떻게 놀이가 이어졌는지 대여섯 줄. 아이들이 한 말을 따옴표로 하나 넣으면 생생해요.] <span style="{HL()}">"[아이가 한 말]"</span></span>'
 f'{h3("이 놀이로 자라는 힘",O)}<span style="{BODY}">· [몸으로 · 생각으로 · 마음으로 자라는 점 한 줄씩]<br>· [ ]<br>· [ ]</span></div>'
 f'<div style="display: flex; flex-direction: column; gap: 10px">'
 f'<span style="{PEN}; font-size: 30px; line-height: 32px; color: {G}">집에서는</span>'
 +step(1,Y,'[이어 놀기 1]','[집에 있는 것으로 해 볼 방법 두 줄]')+step(2,PK,'[이어 놀기 2]','[두 줄]')+step(3,'#A9C8F2','[이어 놀기 3]','[두 줄]')+
 f'{h3("이렇게 물어봐 주세요")}'+bubble('"[오늘 무엇을 만들었어? 같은 열린 질문]"')+bubble('"[그다음엔 어떻게 하고 싶어? 같은 질문]"')+
 '</div></div>'
 f'<div style="padding: 14px 40px 0">{src()}</div>'+foot(O))))
# 57 모노 한 장 포스터
D.append((57,'한 장으로 보는 양육 팁 · 모노',page('#FFFFFF','#2A2622',
 f'<div style="padding: 34px 44px 0; display: flex; flex-direction: column; gap: 18px">'
 f'<div style="display: flex; justify-content: space-between; align-items: baseline"><span style="font-size: 15px; font-weight: 700; letter-spacing: 0.2em">SEO SHIN · PARENT NOTE</span><span style="font-size: 14px; font-weight: 600; color: #6A625A">[0월 0주] 가정통신문 2쪽</span></div>'
 f'<div style="height: 4px; background: {INK}"></div>'
 f'<div style="{SCR}; font-size: 30px; line-height: 34px">This week</div>'
 f'<div style="font-size: 50px; line-height: 62px; font-weight: 700; letter-spacing: -0.04em">[이번 주 핵심을<br>두 줄로 크게]</div>'
 f'<span style="font-size: 15px; line-height: 25px; color: #4A443F">[주제를 고른 까닭과 영유아 발달 관점의 설명을 다섯 줄 안팎으로 적어요. 부모님을 가르치는 말투보다 함께 고민하는 말투로 적어요.]</span>'
 f'<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0; border-top: 2px solid {INK}; border-bottom: 2px solid {INK}">'
 +''.join(f'<div style="padding: 16px 16px 18px; {"border-left: 1px solid #CFC8C0;" if i else ""} display: flex; flex-direction: column; gap: 6px"><span style="font-size: 40px; line-height: 44px; font-weight: 700; color: {c}">0{i+1}</span><span style="font-size: 17px; line-height: 23px; font-weight: 700">[실천 {i+1} 제목]</span><span style="font-size: 13.5px; line-height: 22px">[실천 방법 서너 줄]</span></div>' for i,c in enumerate([G,O,B]))+
 '</div>'
 f'<div style="display: flex; gap: 18px; align-items: center; background: #F4F1EA; padding: 18px 22px"><span style="{PEN}; font-size: 30px; line-height: 32px; color: {G}; flex: none">한마디</span><span style="font-size: 17px; line-height: 26px; font-weight: 600">"[오늘 저녁 아이에게 건네 볼 한마디]"</span></div>'
 +src()+'</div>'+foot(INK))))
items=[dict(id=f"P{no-49}",no=None,label=f"부모 {no-49}",name=name,group="edu",w=794,h=1123,html=html,edu=True) for no,name,html in D]
json.dump(items,open(sys.argv[1],'w'),ensure_ascii=False)
print(len(items))
