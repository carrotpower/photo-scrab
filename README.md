# 포토스크랩

아이와의 추억 사진(여행, 만들기·그리기 활동)을 골라 넣으면 A4 세로 앨범 페이지가 자동으로 짜이고, PDF로 저장해 인쇄할 수 있는 웹앱입니다. 인쇄물은 클리어파일에 끼워 아이가 넘겨 보는 용도로 설계했습니다.

- 가로·세로 사진이 한 줄에 섞여도 좌우가 맞게 배치됩니다(시간순 유지).
- 페이지 맨 위에 제목, 사진 왼쪽 위에 촬영 날짜·시간, 사진 아래에 코멘트 칸.
- 제목과 코멘트는 입력해도 되고, 비워 두면 손글씨용 밑줄이 인쇄됩니다.
- 서버가 없습니다. 사진과 앨범은 브라우저 안(IndexedDB)에만 저장됩니다.
- 앨범 하나를 `.album.zip` 파일로 내보내고 다른 기기에서 가져올 수 있습니다.
- PC 브라우저와 폰 브라우저에서 같은 주소로 동작하며, 홈 화면에 설치(PWA)할 수 있습니다.

설계 문서: [docs/superpowers/specs/2026-12-01-photo-album-design.md](docs/superpowers/specs/2026-12-01-photo-album-design.md)

## 개발

Node 22 이상.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 단위 테스트 (vitest)
npm run lint       # 타입 검사
npm run build      # dist/
```

브라우저 자동 점검(헤드리스 크로미움으로 앨범 생성 → 편집 → PDF/zip 내보내기까지 돌리고 스크린샷을 `tmp/shots/`에 남김):

```bash
node scripts/make-sample-photos.mjs   # EXIF가 든 샘플 사진을 tmp/samples/에 생성
npx vite --port 5199 --strictPort      # 다른 터미널에서
node scripts/ui-check.mjs
```

## 배포 (GitHub Pages)

`.github/workflows/deploy.yml`이 `main`에 푸시될 때 빌드해서 Pages에 올립니다. 저장소 이름이 `photo-scrab`이라고 가정하고 `VITE_BASE=/photo-scrab/`로 빌드합니다. 이름이 다르면 그 값을 바꾸세요.

```bash
gh auth login
gh repo create photo-scrab --public --source=. --push
```

그다음 GitHub 저장소 Settings → Pages → Source를 **GitHub Actions**로 설정하면 `https://<계정>.github.io/photo-scrab/` 에서 열립니다. 무료 계정은 공개 저장소만 Pages를 쓸 수 있습니다. 사진이나 앨범 데이터는 저장소에 들어가지 않습니다.

## 구조

```
src/lib/layout     줄 나눔(DP)과 페이지 나눔 — mm 단위 좌표
src/lib/text       폰트 측정과 글자 맞춤(fontkit)
src/lib/image      EXIF, 축소, HEIC 변환, 가져오기
src/lib/storage    IndexedDB(Dexie), 앨범 zip 패키지
src/lib/pdf        pdf-lib 렌더러
src/components     화면(앨범 목록, 편집, SVG 미리보기)
```

미리보기(SVG)와 PDF는 같은 레이아웃 결과와 같은 폰트 측정을 쓰므로 화면에서 본 대로 인쇄됩니다.

## 글꼴

[Pretendard](https://github.com/orioncactus/pretendard) (SIL Open Font License). `public/fonts/`에 포함되어 있습니다.
