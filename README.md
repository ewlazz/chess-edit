# 체스 에딧

체스 기보를 세로 쇼츠 에딧으로 만드는 편집 도구입니다. 기보와 노래를 넣으면 드롭에 맞춰 연출이 자동으로 배치되고, 고친 뒤 MP4로 저장합니다. 서버 없이 브라우저에서만 돌아갑니다.

## 쓰는 법

1. `index.html`을 웹 서버나 GitHub Pages로 엽니다. PC 크롬을 권장합니다.
2. **기보** 탭에 PGN을 붙여넣고 구간을 고릅니다.
3. **노래** 탭에서 노래를 넣습니다. BPM과 드롭을 자동으로 찾습니다.
4. **연출** 탭에서 마음에 안 드는 수만 바꿉니다. 타임라인의 블록 끝을 끌면 박자가 바뀝니다.
5. **저장** 탭에서 MP4를 만듭니다.

희생 발사와 메이트에서는 그 기물의 이름(the queen, the rook, the bishop, the knight)이 나오고, 소리가 끝나는 순간 기물이 내려찍습니다.

노래와 내 효과음, 편집 설정은 쓰는 사람의 브라우저에만 저장됩니다.

## 연출 카드

| 카드 | 나오는 수 | 내용 |
| --- | --- | --- |
| 오프닝 | 첫 수 | 바로 앞의 몇 수를 빠르게 지나간 뒤 첫 연출로 연결 |
| 희생 발사 | 킹을 뺀 모든 기물 | 떠올랐다가 드롭에 내려찍기 |
| 포크 | 포크가 되는 수 | 노려진 기물에 화살표가 박자마다 꽂힘 |
| 핀 | 핀이 되는 수 | 광선이 뒤 기물까지 관통, 묶인 기물은 사슬에 걸림 |
| 도망 실패 | 체크 | 킹이 옆 칸으로 튀다 막혀 튕겨 나옴 |
| 불의 고리 | 체크 | 갈 수 없는 칸이 차례로 불탐 |
| 공개 메이트 | 뒤 기물이 체크하는 메이트 | 비켜서면 뒤에서 광선이 관통 |
| 메이트 | 메이트 | 어두워진 뒤 마지막 한 방, 킹 기절 |
| 춤 | 마지막 수 뒤 | 디스코 바닥, 선글라스, 희생된 기물 복귀 |

## 폴더

```
index.html        완성된 페이지 (build.py가 만듦, 직접 고치지 않기)
build.py          src와 assets를 index.html 하나로 합침
src/page.html     화면 구조와 스타일
src/game.js       기보 읽기, 포크·핀·희생·막힌 칸 찾기, 자동 연출
src/scene.js      수와 박자를 시간표로 바꾸기, 표정, 카메라
src/opening.js    오프닝: 앞선 수 빠르게 지나가기
src/render.js     한 순간의 화면 그리기
src/dance.js      마지막 춤
src/audio.js      BPM·드롭 분석, 재생, 소리 섞기
src/save.js       MP4 만들기
src/ui.js         편집 화면과 타임라인
src/vendor/       chess.js
assets/           기물 이미지, 효과음
lib/              MP4 인코더 (Mediabunny)
```

## 고치기

`src`를 고친 뒤 다시 합칩니다. 파이썬 3만 있으면 됩니다.

```
python build.py
python -m http.server 8000
```

그다음 `http://localhost:8000`을 엽니다. `python build.py --single`은 더블클릭으로 열 수 있는 파일 하나(`chess-edit-tool.html`)도 만듭니다.

## 사용한 라이브러리

- [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause)
- [Mediabunny](https://mediabunny.dev) (MPL-2.0)
