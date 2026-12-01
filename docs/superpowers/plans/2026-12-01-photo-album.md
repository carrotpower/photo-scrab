# 아이 추억 앨범 제작 웹앱 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 골라진 사진 묶음을 넣으면 A4 세로 페이지들이 자동으로 짜이고, 제목·날짜·코멘트 칸이 들어간 PDF를 브라우저 안에서 만들어 내려받는 로컬 우선 웹앱(PWA).

**Architecture:** 순수 TypeScript 레이아웃 엔진(`src/lib/layout`)이 사진 비율 목록을 mm 단위 좌표의 `Page[]`로 바꾸고, 화면 미리보기(SVG, viewBox 210×297)와 PDF 렌더러(pdf-lib)가 같은 `Page[]`를 그린다. 사진은 가져올 때 축소해 IndexedDB(Dexie)에 저장하고, 앨범 하나를 zip 패키지로 내보내고 가져올 수 있다. 서버 없음. GitHub Pages에 정적 배포.

**Tech Stack:** Node 22 LTS, Vite 6, React 19, TypeScript(strict), Tailwind CSS v4, shadcn/ui, Zustand, react-router-dom(HashRouter), Dexie, exifr, heic2any, pdf-lib + @pdf-lib/fontkit, fontkit, fflate, @dnd-kit/sortable, vite-plugin-pwa, Vitest + fake-indexeddb, jpeg-js(테스트 픽스처용).

**Spec:** `docs/superpowers/specs/2026-12-01-photo-album-design.md`

## Global Constraints

- 용지 A4 세로 210×297mm, 사방 여백 12mm → 콘텐츠 폭 W=186mm, 제목 영역 18mm + 아래 여백 6mm → 본문 높이 249mm. 단면 인쇄.
- 사진은 자르지 않는다. 비율 그대로. 시간 순서를 바꾸지 않는다(사용자 드래그 제외).
- 크기 프리셋 기준 줄 높이: normal 65mm(기본), large 85mm, small 50mm. 줄당 최대 3장. 날짜 띠 4mm(7pt), 코멘트 칸 18mm(밑줄 2개, 최대 30mm·밑줄 3개), 줄 간격 6mm, 사진 가로 간격 5mm, 마지막 줄 최대 확대 1.25배.
- 글자: 제목 20pt→최소 12pt 한 줄, 쪽수 9pt "2/4", 코멘트 10pt→최소 7pt, 날짜 7pt "2026.11.14 10:32". 색: 본문 #222222, 날짜 #777777, 밑줄 #C8C8C8 0.3pt.
- 이미지 저장: 인쇄용 긴 변 2000px JPEG 품질 0.85, 썸네일 긴 변 400px JPEG 0.8. 원본 미보관. 촬영시각은 타임존 없는 문자열 `YYYY-MM-DDTHH:mm:ss`로 저장.
- 사진·앨범 데이터는 기기 밖으로 나가지 않는다. 네트워크 요청은 앱 파일과 폰트 파일만.
- UI 문구는 한국어. 폰트 Pretendard(OFL). 앱 이름 "포토스크랩"(Claude 결정, 변경 가능).
- 모든 라이브러리 코드는 `src/lib/**` 아래 순수 TS로 두고 React에 의존하지 않는다. 단위 테스트는 Vitest.
- 커밋 메시지는 Conventional Commits(`feat:`, `test:`, `chore:`), 끝에 `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.

## Review Focus

1. **사진 0장 앨범**(새 앨범에서 가져오기 취소, 또는 모두 삭제): 레이아웃은 빈 배열, 미리보기는 빈 상태 화면, PDF 저장 버튼 비활성. → Task 3 `paginate([])`, Task 11 빈 상태.
2. **파노라마처럼 아주 넓은 사진(비율 3.0 이상)이 한 장짜리 줄**: 폭 186mm를 넘지 않게 사진을 줄이고, 옆 공간이 30mm 미만이면 코멘트는 아래로. → Task 2.
3. **코멘트에 줄바꿈이 있거나 띄어쓰기 없는 긴 문자열**: 줄바꿈은 강제 개행, 긴 단어는 글자 단위로 끊고, 최소 크기에서도 안 들어가면 `null`. → Task 4.
4. **EXIF 날짜가 있지만 깨진 값(`0000:00:00 00:00:00`, 빈 문자열)**: null로 처리해 "날짜 없음". → Task 6.
5. **이미지가 아닌 파일(동영상, 텍스트)을 함께 선택**: 건너뛰고 토스트로 알리며 나머지는 정상 가져오기. 손상된 앨범 zip 가져오기는 오류 메시지만 내고 부분 앨범을 남기지 않는다. → Task 6 `isSupportedImage`, Task 8.

---

## 파일 구조

```
C:\photo_scrab\
  package.json  vite.config.ts  tsconfig.json  index.html  components.json(shadcn)
  .github/workflows/deploy.yml
  public/fonts/Pretendard-Regular.otf        # OFL, 약 2MB
  public/icons/                              # PWA 아이콘
  src/
    main.tsx  App.tsx  index.css              # 테마 토큰, Tailwind
    lib/
      layout/metrics.ts      프리셋 → LayoutMetrics, 파생 치수(W, bodyH, titleBox, pageNumberBox)
      layout/rows.ts         breakIntoRows: 줄 나눔 DP
      layout/pages.ts        paginate: 페이지 나눔 + 세로 채움 + 절대 좌표
      layout/index.ts        layoutAlbum(photos, preset)
      text/measure.ts        fontkit 기반 글자 폭 측정, fitSingleLine, fitLines
      model/types.ts         Album, PhotoRecord, SizePreset, ImportedPhoto
      model/ordering.ts      sortByTime, orderAfterAdding
      model/format.ts        formatCaptured
      image/exif.ts          parseExifDateTime, readCaptureTime
      image/resize.ts        fitWithin, decodeAndResize
      image/heic.ts          ensureDecodable
      image/import.ts        isSupportedImage, importFiles
      storage/db.ts          Dexie 스키마 v1
      storage/albums.ts      앨범·사진 CRUD
      storage/package.ts     exportAlbumPackage / importAlbumPackage (zip)
      pdf/draw.ts            mm→pt, y 변환, 밑줄 위치
      pdf/render.ts          renderAlbumPdf
    state/editorStore.ts     Zustand: 편집 중 앨범 상태 + 저장 동기화
    components/ui/           shadcn 부품(복사됨)
    components/preview/PageSvg.tsx       한 페이지 SVG
    components/preview/PagePreviewList.tsx
    components/editor/EditorPage.tsx  TopBar.tsx  PhotoStrip.tsx  PhotoEditDialog.tsx  ExportMenu.tsx
    components/albums/AlbumListPage.tsx  AlbumCard.tsx  NewAlbumDialog.tsx
    components/common/ImportProgressDialog.tsx  EmptyState.tsx
  tests/fixtures/landscape.jpg  portrait.jpg   # jpeg-js로 생성한 작은 JPEG
  scripts/make-fixtures.mjs
```

---

### Task 1: 개발 환경과 프로젝트 골격

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `vitest.config.ts`, `.gitignore`, `README.md`
- Test: `src/lib/smoke.test.ts`

**Interfaces:**
- Produces: `npm run dev`, `npm test`(vitest run), `npm run build`, `npm run lint`(tsc --noEmit). 이후 모든 Task가 이 스크립트를 쓴다.

- [ ] **Step 1: Node 22 LTS 설치**

Run (PowerShell): `winget install OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements`
그 다음 새 셸에서 `node --version` → `v22.x.x`, `npm --version` 출력 확인.

- [ ] **Step 2: git 저장소 초기화**

Run: `cd C:\photo_scrab; git init -b main; git add docs; git commit -m "docs: add design spec and implementation plan"`

- [ ] **Step 3: Vite React-TS 템플릿 생성 후 현재 폴더로 이동**

Run: `cd C:\photo_scrab; npm create vite@latest photo-scrab-tmp -- --template react-ts`
생성된 `photo-scrab-tmp\*`(숨김 파일 포함)를 `C:\photo_scrab\`로 옮기고 임시 폴더 삭제. `package.json`의 `name`을 `photo-scrab`으로.

- [ ] **Step 4: 의존성 설치**

Run:
```
npm install
npm install -D vitest fake-indexeddb @types/node jpeg-js tailwindcss @tailwindcss/vite @types/fontkit
npm install zustand react-router-dom dexie exifr heic2any pdf-lib @pdf-lib/fontkit fontkit fflate @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

- [ ] **Step 5: 설정 파일**

`vite.config.ts`: 플러그인 `react()`, `tailwindcss()`; `base: process.env.VITE_BASE ?? '/'`; `resolve.alias['@'] = './src'`.
`vitest.config.ts`: `environment: 'node'`, `include: ['src/**/*.test.ts']`, 같은 alias.
`tsconfig.json`: `strict: true`, `paths: {"@/*": ["./src/*"]}`.
`src/index.css` 첫 줄 `@import "tailwindcss";`.
`package.json` scripts: `dev`, `build`(tsc -b && vite build), `preview`, `test`(vitest run), `test:watch`(vitest), `lint`(tsc --noEmit).

- [ ] **Step 6: 스모크 테스트 작성**

`src/lib/smoke.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
describe('toolchain', () => { it('runs', () => { expect(1 + 1).toBe(2) }) })
```

- [ ] **Step 7: 실행 확인**

Run: `npm test` → `1 passed`. Run: `npm run build` → `dist/` 생성, 오류 없음. Run: `npm run dev` 후 브라우저에서 Vite 기본 화면 확인 뒤 종료.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "chore: scaffold Vite + React + TS project with Tailwind and Vitest"
```

---

### Task 2: 레이아웃 치수와 줄 나눔(DP)

**Files:**
- Create: `src/lib/layout/metrics.ts`, `src/lib/layout/rows.ts`
- Test: `src/lib/layout/metrics.test.ts`, `src/lib/layout/rows.test.ts`

**Interfaces:**
- Produces (`metrics.ts`):
```ts
export type SizePreset = 'normal' | 'large' | 'small'
export interface Box { x: number; y: number; w: number; h: number }   // mm
export interface LayoutMetrics {
  pageW: 210; pageH: 297; margin: 12; titleH: 18; titleGap: 6
  baseRowH: number        // normal 65, large 85, small 50
  dateH: 4; commentH: 18; commentHMax: 30; rowGap: 6; photoGap: 5
  maxPerRow: 3; maxStretch: 1.25; singlePenalty: 4; minSideComment: 30
}
export function metricsFor(preset: SizePreset): LayoutMetrics
export function contentWidth(m: LayoutMetrics): number      // 186
export function bodyHeight(m: LayoutMetrics): number        // 249
export function bodyTop(m: LayoutMetrics): number           // 36 (= margin + titleH + titleGap)
export function titleBox(m: LayoutMetrics): Box             // {x:12, y:12, w:166, h:18}
export function pageNumberBox(m: LayoutMetrics): Box        // {x:178, y:12, w:20, h:18}
```
- Produces (`rows.ts`):
```ts
export interface PhotoAspect { id: string; aspect: number }   // aspect = width / height
export interface RowPhoto { id: string; x: number; w: number } // x: 줄 왼쪽 기준 mm
export interface Row { photos: RowPhoto[]; photoH: number; width: number; wideComment: boolean }
export function breakIntoRows(photos: PhotoAspect[], m: LayoutMetrics): Row[]
```

- [ ] **Step 1: metrics 테스트**

`metrics.test.ts`:
```ts
it('normal preset derives spec dimensions', () => {
  const m = metricsFor('normal')
  expect(m.baseRowH).toBe(65)
  expect(contentWidth(m)).toBe(186)
  expect(bodyHeight(m)).toBe(249)
  expect(bodyTop(m)).toBe(36)
  expect(titleBox(m)).toEqual({ x: 12, y: 12, w: 166, h: 18 })
  expect(pageNumberBox(m)).toEqual({ x: 178, y: 12, w: 20, h: 18 })
})
it('large and small presets change only baseRowH', () => {
  expect(metricsFor('large').baseRowH).toBe(85)
  expect(metricsFor('small').baseRowH).toBe(50)
})
```

- [ ] **Step 2: 실패 확인** — Run: `npm test -- metrics` → FAIL (module not found)

- [ ] **Step 3: `metrics.ts` 구현** — 위 인터페이스 그대로. 상수는 Global Constraints 값.

- [ ] **Step 4: 통과 확인** — Run: `npm test -- metrics` → PASS

- [ ] **Step 5: rows 테스트**

`rows.test.ts` (L = 4/3, P = 3/4, m = metricsFor('normal'), W=186, gap=5):
```ts
const L = 4 / 3, P = 3 / 4
const ph = (n: number, a: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, aspect: a }))
const widthOf = (r: Row) => r.photos[r.photos.length - 1].x + r.photos[r.photos.length - 1].w

it('two landscapes fill one justified row', () => {
  const rows = breakIntoRows(ph(2, L), m)
  expect(rows).toHaveLength(1)
  expect(rows[0].photoH).toBeCloseTo((186 - 5) / (2 * L), 3)   // ≈ 67.9
  expect(widthOf(rows[0])).toBeCloseTo(186, 3)
  expect(rows[0].photos[1].x).toBeCloseTo(rows[0].photos[0].w + 5, 3)
})
it('mixes orientations in one row and keeps order', () => {
  const rows = breakIntoRows([{ id: 'a', aspect: L }, { id: 'b', aspect: P }, { id: 'c', aspect: P }], m)
  expect(rows).toHaveLength(1)
  expect(rows[0].photos.map(p => p.id)).toEqual(['a', 'b', 'c'])
})
it('never puts more than 3 photos in a row', () => {
  for (const r of breakIntoRows(ph(7, P), m)) expect(r.photos.length).toBeLessThanOrEqual(3)
})
it('avoids a single-photo row in the middle (7 landscapes)', () => {
  const rows = breakIntoRows(ph(7, L), m)
  expect(rows.slice(0, -1).every(r => r.photos.length >= 2)).toBe(true)
})
it('any single-photo row is a wide-comment row at base height', () => {
  const rows = breakIntoRows([...ph(5, L), { id: 'z', aspect: P }], m)
  for (const r of rows.filter(r => r.photos.length === 1)) {
    expect(r.wideComment).toBe(true); expect(r.photoH).toBe(65)
  }
})
it('single wide panorama is capped to content width and comment goes below', () => {
  const rows = breakIntoRows([{ id: 'pano', aspect: 3.2 }], m)
  expect(rows).toHaveLength(1)
  expect(widthOf(rows[0])).toBeLessThanOrEqual(186)
  expect(rows[0].wideComment).toBe(false)                 // 옆 공간 < 30mm
  expect(rows[0].photoH).toBeCloseTo(186 / 3.2, 3)
})
it('an album of just two portraits is stretched at most 1.25x and left-aligned', () => {
  const rows = breakIntoRows(ph(2, P), m)
  expect(rows).toHaveLength(1)
  expect(rows[0].photoH).toBeCloseTo(65 * 1.25, 3)        // 자연 높이 120.7mm → 81.25mm로 제한
  expect(widthOf(rows[0])).toBeCloseTo(2 * P * 65 * 1.25 + 5, 3)   // ≈ 126.9 < 186
})
it('a non-last row is always justified to full width', () => {
  const rows = breakIntoRows([...ph(2, L), ...ph(3, L)], m)
  for (const r of rows.slice(0, -1)) expect(widthOf(r)).toBeCloseTo(186, 3)
})
it('empty input gives no rows', () => { expect(breakIntoRows([], m)).toEqual([]) })
it('preserves every photo exactly once in order', () => {
  const input = [L, P, L, L, P, P, P, L, 1.0, P, L].map((a, i) => ({ id: `i${i}`, aspect: a }))
  const ids = breakIntoRows(input, m).flatMap(r => r.photos.map(p => p.id))
  expect(ids).toEqual(input.map(p => p.id))
})
```

- [ ] **Step 6: 실패 확인** — Run: `npm test -- rows` → FAIL

- [ ] **Step 7: `rows.ts` 구현**

알고리즘(시그니처와 테스트가 정하지 않는 부분):
- 그룹 `g`(k장)의 자연 높이 `h = (W - (k-1)*photoGap) / Σaspect`.
- 비용 `cost(h) = ((h - H0) / H0)^2`.
- k ≥ 2, 마지막 줄 아님: 높이 `h`, 폭 W(justified). 비용 `cost(h)`.
- k ≥ 2, 마지막 줄: `h' = min(h, H0*maxStretch)`; 폭 = Σ(aspect*h') + gaps(≤ W, 왼쪽 정렬). 비용 `cost(h')`.
- k = 1: `photoH = H0`, `w = min(aspect*H0, W)`; 폭이 W에 걸려 줄어들면 `photoH = w/aspect`. `wideComment = (W - w - photoGap) >= minSideComment`. 비용 = 마지막이면 0.25, 아니면 `singlePenalty`.
- DP: `best[i] = min_{k=1..maxPerRow} best[i-k] + cost(group(i-k..i-1), isLast = i===n)`. 역추적으로 Row[] 생성. `width`는 실제 차지한 폭.

- [ ] **Step 8: 통과 확인** — Run: `npm test` → 전체 PASS

- [ ] **Step 9: Commit**

```bash
git add src/lib/layout
git commit -m "feat(layout): metrics and justified row breaking with DP"
```

---

### Task 3: 페이지 나눔, 세로 채움, 절대 좌표

**Files:**
- Create: `src/lib/layout/pages.ts`, `src/lib/layout/index.ts`
- Test: `src/lib/layout/pages.test.ts`

**Interfaces:**
- Consumes: `Row`, `LayoutMetrics`, `bodyTop/bodyHeight/contentWidth` (Task 2)
- Produces:
```ts
export interface PlacedPhoto {
  id: string
  photo: Box          // 사진 영역(절대 mm, 페이지 왼쪽 위 원점)
  dateBox: Box        // 사진 바로 위, 높이 dateH
  commentBox: Box     // 아래 또는 옆
  commentLines: 2 | 3
  sideComment: boolean
}
export interface Page { index: number; photos: PlacedPhoto[] }
export function paginate(rows: Row[], m: LayoutMetrics): Page[]
// index.ts
export function layoutAlbum(photos: PhotoAspect[], preset: SizePreset): Page[]
export * from './metrics'; export * from './rows'; export * from './pages'
```

- [ ] **Step 1: 테스트**

`pages.test.ts` (m = normal; 줄 하나의 기본 높이 = 4 + photoH + 18):
```ts
const row = (n: number, photoH: number, wide = false): Row => ({
  photos: Array.from({ length: n }, (_, i) => ({ id: `r${photoH}-${i}-${Math.random()}`, x: i * 60, w: 55 })),
  photoH, width: n * 60 - 5, wideComment: wide,
})
it('empty rows → no pages', () => { expect(paginate([], m)).toEqual([]) })
it('two 65mm rows fit one page; three do not', () => {
  expect(paginate([row(2, 65), row(2, 65)], m)).toHaveLength(1)
  expect(paginate([row(2, 65), row(2, 65), row(2, 65)], m)).toHaveLength(2)
})
it('first row starts at bodyTop and date box sits above the photo', () => {
  const [page] = paginate([row(2, 65), row(2, 65)], m)
  const p = page.photos[0]
  expect(p.dateBox.y).toBe(36); expect(p.dateBox.h).toBe(4)
  expect(p.photo.y).toBe(40); expect(p.photo.x).toBe(12)
  expect(p.commentBox.y).toBeCloseTo(p.photo.y + p.photo.h, 6)
})
it('leftover space grows comment boxes up to 30mm then spreads into row gaps', () => {
  // 2줄: 사용 = 2*(4+65+18) + 6 = 180, 남음 69 → 코멘트 각 +12 (18→30, 24 소모) → 남은 45는 줄 사이 간격 하나에 추가
  const [page] = paginate([row(2, 65), row(2, 65)], m)
  const top = page.photos[0], bottom = page.photos[2]
  expect(top.commentBox.h).toBeCloseTo(30, 6); expect(top.commentLines).toBe(3)
  expect(bottom.commentBox.h).toBeCloseTo(30, 6)
  expect(bottom.dateBox.y).toBeCloseTo(36 + 4 + 65 + 30 + 6 + 45, 6)
  expect(bottom.commentBox.y + bottom.commentBox.h).toBeCloseTo(36 + 249, 6)  // 본문 바닥에 닿음
})
it('a last page less than half full is top-aligned with base sizes', () => {
  const pages = paginate([row(2, 65), row(2, 65), row(2, 65)], m)
  const last = pages[1].photos[0]
  expect(last.commentBox.h).toBe(18); expect(last.commentLines).toBe(2)
})
it('wide-comment row puts the comment beside the photo spanning its height', () => {
  const [page] = paginate([row(1, 65, true), row(2, 65)], m)
  const p = page.photos[0]
  expect(p.sideComment).toBe(true); expect(p.commentLines).toBe(3)
  expect(p.commentBox.x).toBeCloseTo(p.photo.x + p.photo.w + 5, 6)
  expect(p.commentBox.w).toBeCloseTo(186 - p.photo.w - 5, 6)
  expect(p.commentBox.h).toBeCloseTo(p.photo.h, 6)
})
it('layoutAlbum composes rows and pages', () => {
  const pages = layoutAlbum([{ id: 'a', aspect: 4 / 3 }, { id: 'b', aspect: 3 / 4 }], 'normal')
  expect(pages).toHaveLength(1); expect(pages[0].photos.map(p => p.id)).toEqual(['a', 'b'])
})
```

- [ ] **Step 2: 실패 확인** — Run: `npm test -- pages` → FAIL

- [ ] **Step 3: `pages.ts` 구현**

규칙: 줄 기본 높이 `rowH = dateH + photoH + (wideComment ? 0 : commentH)`. 순서대로 담되 `used + rowH + (n>0 ? rowGap : 0) > bodyH`이면 새 페이지(한 줄이 혼자 bodyH를 넘으면 그래도 그 페이지에 둔다). 채움: 마지막 페이지이고 `used < bodyH/2`면 생략. 아니면 `leftover = bodyH - used`; 아래 코멘트가 있는 줄 수 `c`에 대해 `grow = min(commentHMax - commentH, leftover / c)`(c=0이면 0); `commentLines = (commentH+grow) >= 27 ? 3 : 2`; 남은 `leftover - grow*c`를 줄 사이 `n-1` 간격에 균등 추가(n=1이면 추가 없음). 옆 코멘트 박스: `x = photo.x + photo.w + photoGap`, `w = W - photo.w - photoGap`, `h = photo.h`, `commentLines = 3`(옆 칸은 항상 3줄).

- [ ] **Step 4: 통과 확인** — Run: `npm test` → 전체 PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/layout
git commit -m "feat(layout): pagination with vertical fill and absolute placement"
```

---

### Task 4: 글자 폭 측정과 맞춤(fit)

**Files:**
- Create: `src/lib/text/measure.ts`, `public/fonts/Pretendard-Regular.otf`, `public/fonts/LICENSE-Pretendard.txt`
- Test: `src/lib/text/measure.test.ts`

**Interfaces:**
- Produces:
```ts
export interface TextMeasurer { widthMm(text: string, sizePt: number): number }
export function createMeasurer(fontBytes: Uint8Array): TextMeasurer          // fontkit.create
export function fitSingleLine(text: string, maxWidthMm: number, maxPt: number, minPt: number, tm: TextMeasurer): number | null
export interface FittedText { sizePt: number; lines: string[] }
export function fitLines(text: string, maxWidthMm: number, maxLines: number, maxPt: number, minPt: number, tm: TextMeasurer): FittedText | null
export const PT_PER_MM = 72 / 25.4
```

- [ ] **Step 1: 폰트 가져오기**

GitHub `orioncactus/pretendard` 최신 릴리스 zip에서 `Pretendard-Regular.otf`를 꺼내 `public/fonts/`에 두고 OFL 라이선스 파일을 옆에 둔다. Run: `ls -l public/fonts` → otf 약 1.5~2.5MB.

- [ ] **Step 2: 테스트**

`measure.test.ts` (fs로 otf 읽어 `createMeasurer`):
```ts
const tm = createMeasurer(new Uint8Array(readFileSync('public/fonts/Pretendard-Regular.otf')))
it('measures width that grows with size and length', () => {
  expect(tm.widthMm('가나다', 10)).toBeGreaterThan(tm.widthMm('가나', 10))
  expect(tm.widthMm('가나다', 20)).toBeCloseTo(tm.widthMm('가나다', 10) * 2, 3)
})
it('fitSingleLine returns maxPt when it fits, shrinks otherwise, null below minPt', () => {
  expect(fitSingleLine('경주 여행', 166, 20, 12, tm)).toBe(20)
  const long = '아주 긴 제목 '.repeat(6)   // 20pt에선 약 220mm로 넘치고 12pt에선 약 140mm로 들어감
  const s = fitSingleLine(long, 166, 20, 12, tm)
  expect(s).not.toBeNull(); expect(s!).toBeLessThan(20); expect(s!).toBeGreaterThanOrEqual(12)
  expect(fitSingleLine('제목 '.repeat(60), 166, 20, 12, tm)).toBeNull()
})
it('fitLines wraps at spaces, honors explicit newlines, breaks long words by character', () => {
  const r = fitLines('첫째 줄\n둘째 줄', 80, 2, 10, 7, tm)!
  expect(r.lines).toEqual(['첫째 줄', '둘째 줄']); expect(r.sizePt).toBe(10)
  const r2 = fitLines('가'.repeat(40), 40, 2, 10, 7, tm)
  expect(r2 === null || r2.lines.length <= 2).toBe(true)
  expect(fitLines('가'.repeat(400), 40, 2, 10, 7, tm)).toBeNull()
})
```

- [ ] **Step 3: 실패 확인** — Run: `npm test -- measure` → FAIL

- [ ] **Step 4: `measure.ts` 구현**

`widthMm = font.layout(text).advanceWidth / font.unitsPerEm * sizePt / PT_PER_MM`. `fitSingleLine`은 maxPt에서 0.5pt씩 줄이며 첫 번째로 들어가는 크기. `fitLines`는 각 크기에서 `\n`으로 먼저 나누고, 단어(공백 기준) 단위 greedy 줄바꿈, 단어가 한 줄보다 길면 글자 단위로 끊는다. 줄 수가 maxLines 이하가 되는 가장 큰 크기를 반환.

- [ ] **Step 5: 통과 확인** — Run: `npm test` → PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/text public/fonts
git commit -m "feat(text): fontkit-based measurer with single-line and multi-line fitting"
```

---

### Task 5: 데이터 모델, 정렬 규칙, 날짜 표기

**Files:**
- Create: `src/lib/model/types.ts`, `src/lib/model/ordering.ts`, `src/lib/model/format.ts`
- Test: `src/lib/model/ordering.test.ts`, `src/lib/model/format.test.ts`

**Interfaces:**
- Produces:
```ts
// types.ts
export type { SizePreset } from '@/lib/layout/metrics'
export interface Album { id: string; title: string; sizePreset: SizePreset; photoOrder: string[]; manuallyOrdered: boolean; createdAt: string; updatedAt: string }
export interface PhotoRecord { id: string; albumId: string; printBlob: Blob; thumbBlob: Blob; width: number; height: number; capturedAt: string | null; comment: string; originalName: string; selectionIndex: number }
export interface ImportedPhoto { printBlob: Blob; thumbBlob: Blob; width: number; height: number; capturedAt: string | null; originalName: string }
export type PhotoTime = Pick<PhotoRecord, 'id' | 'capturedAt' | 'selectionIndex'>
// ordering.ts
export function sortByTime(photos: PhotoTime[]): string[]
export function orderAfterAdding(album: Pick<Album, 'photoOrder' | 'manuallyOrdered'>, existing: PhotoTime[], added: PhotoTime[]): string[]
// format.ts
export function formatCaptured(capturedAt: string | null): string   // '2026-11-14T10:32:05' → '2026.11.14 10:32', null → ''
```

- [ ] **Step 1: 테스트**

```ts
// ordering.test.ts
const t = (id: string, capturedAt: string | null, selectionIndex: number): PhotoTime => ({ id, capturedAt, selectionIndex })
it('sorts by capturedAt ascending, undated photos last in selection order', () => {
  expect(sortByTime([t('c', '2026-11-14T12:00:00', 0), t('n2', null, 1), t('a', '2026-11-14T09:00:00', 2), t('n1', null, 3)]))
    .toEqual(['a', 'c', 'n2', 'n1'])
})
it('ties keep selection order', () => {
  expect(sortByTime([t('b', '2026-01-01T00:00:00', 1), t('a', '2026-01-01T00:00:00', 0)])).toEqual(['a', 'b'])
})
it('adding to a non-manually-ordered album re-sorts everything', () => {
  const existing = [t('a', '2026-11-14T09:00:00', 0), t('c', '2026-11-14T12:00:00', 1)]
  const added = [t('b', '2026-11-14T10:00:00', 2)]
  expect(orderAfterAdding({ photoOrder: ['a', 'c'], manuallyOrdered: false }, existing, added)).toEqual(['a', 'b', 'c'])
})
it('adding to a manually ordered album appends in time order', () => {
  const existing = [t('c', '2026-11-14T12:00:00', 0), t('a', '2026-11-14T09:00:00', 1)]
  const added = [t('y', '2026-11-14T11:00:00', 2), t('x', '2026-11-14T10:00:00', 3)]
  expect(orderAfterAdding({ photoOrder: ['c', 'a'], manuallyOrdered: true }, existing, added)).toEqual(['c', 'a', 'x', 'y'])
})
// format.test.ts
it('formats naive timestamp', () => { expect(formatCaptured('2026-11-14T10:32:05')).toBe('2026.11.14 10:32') })
it('null → empty', () => { expect(formatCaptured(null)).toBe('') })
```

- [ ] **Step 2: 실패 확인** — Run: `npm test -- model` → FAIL
- [ ] **Step 3: 구현** — 문자열 비교로 정렬(ISO 형식이므로 사전순 = 시간순). 날짜 포맷은 문자열 슬라이스로 처리, Date 객체 사용 금지(타임존 회피).
- [ ] **Step 4: 통과 확인** — Run: `npm test` → PASS
- [ ] **Step 5: Commit**

```bash
git add src/lib/model
git commit -m "feat(model): album/photo types, time ordering rules, date formatting"
```

---

### Task 6: 이미지 가져오기 파이프라인 (EXIF, 축소, HEIC)

**Files:**
- Create: `src/lib/image/exif.ts`, `src/lib/image/resize.ts`, `src/lib/image/heic.ts`, `src/lib/image/import.ts`
- Test: `src/lib/image/exif.test.ts`, `src/lib/image/resize.test.ts`, `src/lib/image/import.test.ts`

**Interfaces:**
- Consumes: `ImportedPhoto` (Task 5)
- Produces:
```ts
// exif.ts
export function parseExifDateTime(raw: unknown): string | null   // 'YYYY:MM:DD HH:mm:ss' → 'YYYY-MM-DDTHH:mm:ss'
export async function readCaptureTime(blob: Blob): Promise<string | null>   // exifr.parse(blob, { pick: ['DateTimeOriginal'], reviveValues: false }); 실패/없음 → null
// resize.ts
export function fitWithin(width: number, height: number, maxLong: number): { width: number; height: number }
export async function decodeAndResize(blob: Blob, maxLong: number, quality: number): Promise<{ blob: Blob; width: number; height: number }>
// heic.ts
export function isHeic(file: File): boolean
export async function ensureDecodable(file: File): Promise<Blob>
// import.ts
export function isSupportedImage(file: File): boolean   // image/jpeg, image/png, image/webp, image/heic, image/heif, 또는 확장자 .heic/.heif
export interface ImportProgress { done: number; total: number; currentName: string }
export interface ImportResult { photos: ImportedPhoto[]; skipped: string[] }
export async function importFiles(files: File[], onProgress?: (p: ImportProgress) => void): Promise<ImportResult>
```

- [ ] **Step 1: 테스트 (순수 함수 부분)**

```ts
// exif.test.ts
it('parses EXIF date', () => { expect(parseExifDateTime('2026:11:14 10:32:05')).toBe('2026-11-14T10:32:05') })
it('rejects garbage', () => {
  for (const v of ['0000:00:00 00:00:00', '', undefined, null, 12345, '2026-11-14']) expect(parseExifDateTime(v)).toBeNull()
})
it('readCaptureTime returns null for a blob without EXIF', async () => {
  expect(await readCaptureTime(new Blob([new Uint8Array(100)]))).toBeNull()
})
// resize.test.ts
it('fitWithin shrinks only when needed and keeps aspect', () => {
  expect(fitWithin(4000, 3000, 2000)).toEqual({ width: 2000, height: 1500 })
  expect(fitWithin(3000, 4000, 2000)).toEqual({ width: 1500, height: 2000 })
  expect(fitWithin(800, 600, 2000)).toEqual({ width: 800, height: 600 })
})
// import.test.ts
it('isSupportedImage accepts jpeg/png/webp/heic and rejects video/text', () => {
  const f = (name: string, type: string) => new File([], name, { type })
  expect(isSupportedImage(f('a.jpg', 'image/jpeg'))).toBe(true)
  expect(isSupportedImage(f('a.HEIC', ''))).toBe(true)
  expect(isSupportedImage(f('a.mp4', 'video/mp4'))).toBe(false)
  expect(isSupportedImage(f('a.txt', 'text/plain'))).toBe(false)
})
```

- [ ] **Step 2: 실패 확인** — Run: `npm test -- image` → FAIL
- [ ] **Step 3: 구현**

`decodeAndResize`: `URL.createObjectURL` → `HTMLImageElement` + `await img.decode()`(브라우저가 EXIF 회전을 자동 적용) → `img.naturalWidth/Height`로 `fitWithin` → `<canvas>`에 `drawImage` → `canvas.toBlob('image/jpeg', quality)`; objectURL은 finally에서 revoke. `importFiles`: 지원 안 되는 파일은 `skipped`에 이름 추가; 각 파일에 대해 `readCaptureTime`(원본 File에서, HEIC 변환 전) → `ensureDecodable` → `decodeAndResize(2000, 0.85)`, `decodeAndResize(400, 0.8)` 순차 처리, 매 파일 후 `onProgress`. 한 파일 실패는 `skipped`로 넘기고 계속.

- [ ] **Step 4: 통과 확인** — Run: `npm test` → PASS (브라우저 전용 함수는 Task 10에서 실제 사진으로 확인)
- [ ] **Step 5: Commit**

```bash
git add src/lib/image
git commit -m "feat(image): EXIF capture time, resize pipeline, HEIC conversion, import orchestration"
```

---

### Task 7: IndexedDB 저장소 (Dexie)

**Files:**
- Create: `src/lib/storage/db.ts`, `src/lib/storage/albums.ts`
- Test: `src/lib/storage/albums.test.ts` (`import 'fake-indexeddb/auto'`)

**Interfaces:**
- Consumes: `Album`, `PhotoRecord`, `ImportedPhoto`, `orderAfterAdding`, `sortByTime` (Task 5)
- Produces:
```ts
// db.ts
export class AppDB extends Dexie { albums!: Table<Album, string>; photos!: Table<PhotoRecord, string> }  // version(1).stores({ albums: 'id, updatedAt', photos: 'id, albumId' })
export const db: AppDB
export const newId: () => string   // crypto.randomUUID
// albums.ts
export async function createAlbum(title: string, sizePreset: SizePreset): Promise<Album>
export async function listAlbums(): Promise<Album[]>                      // updatedAt desc
export async function getAlbum(id: string): Promise<Album | undefined>
export async function updateAlbum(id: string, patch: Partial<Pick<Album, 'title' | 'sizePreset' | 'photoOrder' | 'manuallyOrdered'>>): Promise<void>  // updatedAt 갱신
export async function deleteAlbum(id: string): Promise<void>              // 사진도 삭제
export async function getPhotos(albumId: string): Promise<PhotoRecord[]>  // album.photoOrder 순서로
export async function addPhotos(albumId: string, imported: ImportedPhoto[]): Promise<PhotoRecord[]>  // selectionIndex 부여, orderAfterAdding으로 photoOrder 갱신
export async function updatePhoto(id: string, patch: Partial<Pick<PhotoRecord, 'comment' | 'capturedAt'>>): Promise<void>
export async function removePhoto(albumId: string, photoId: string): Promise<void>  // photoOrder에서도 제거
export async function resortByTime(albumId: string): Promise<void>        // manuallyOrdered=false
```

- [ ] **Step 1: 테스트**

```ts
import 'fake-indexeddb/auto'
const blob = () => new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' })
const imp = (name: string, capturedAt: string | null): ImportedPhoto => ({ printBlob: blob(), thumbBlob: blob(), width: 4, height: 3, capturedAt, originalName: name })
beforeEach(async () => { await db.delete(); await db.open() })
it('creates album and adds photos in time order', async () => {
  const a = await createAlbum('경주', 'normal')
  await addPhotos(a.id, [imp('b.jpg', '2026-11-14T12:00:00'), imp('a.jpg', '2026-11-14T09:00:00'), imp('n.jpg', null)])
  const photos = await getPhotos(a.id)
  expect(photos.map(p => p.originalName)).toEqual(['a.jpg', 'b.jpg', 'n.jpg'])
})
it('manual reorder sticks; later additions append', async () => {
  const a = await createAlbum('t', 'normal')
  const [p1, p2] = await addPhotos(a.id, [imp('1', '2026-01-01T00:00:00'), imp('2', '2026-01-02T00:00:00')])
  await updateAlbum(a.id, { photoOrder: [p2.id, p1.id], manuallyOrdered: true })
  const [p3] = await addPhotos(a.id, [imp('3', '2025-12-31T00:00:00')])
  expect((await getAlbum(a.id))!.photoOrder).toEqual([p2.id, p1.id, p3.id])
  await resortByTime(a.id)
  expect((await getAlbum(a.id))!.photoOrder).toEqual([p3.id, p1.id, p2.id])
})
it('removePhoto and deleteAlbum clean up', async () => {
  const a = await createAlbum('t', 'normal')
  const [p1] = await addPhotos(a.id, [imp('1', null)])
  await removePhoto(a.id, p1.id)
  expect(await getPhotos(a.id)).toEqual([])
  await deleteAlbum(a.id)
  expect(await listAlbums()).toEqual([])
})
```

- [ ] **Step 2: 실패 확인** — Run: `npm test -- albums` → FAIL
- [ ] **Step 3: 구현** — Dexie 트랜잭션 안에서 앨범과 사진을 함께 갱신. `selectionIndex`는 기존 최대값+1부터. `addPhotos`가 돌려주는 배열 순서는 입력 순서.
- [ ] **Step 4: 통과 확인** — Run: `npm test` → PASS
- [ ] **Step 5: Commit**

```bash
git add src/lib/storage
git commit -m "feat(storage): Dexie schema and album/photo CRUD with ordering rules"
```

---

### Task 8: 앨범 패키지(zip) 내보내기·가져오기

**Files:**
- Create: `src/lib/storage/package.ts`
- Test: `src/lib/storage/package.test.ts`

**Interfaces:**
- Consumes: Task 7 CRUD, `db`
- Produces:
```ts
export const PACKAGE_SCHEMA_VERSION = 1
export async function exportAlbumPackage(albumId: string): Promise<Blob>   // application/zip
export async function importAlbumPackage(blob: Blob): Promise<Album>       // 새 id 부여, 실패 시 throw, DB에 부분 기록 없음
```
zip 구조: `album.json` = `{ schemaVersion: 1, album: { title, sizePreset, photoOrder, manuallyOrdered }, photos: [{ id, width, height, capturedAt, comment, originalName, selectionIndex }] }`, `photos/<id>.jpg`, `thumbs/<id>.jpg`. fflate `zipSync`/`unzipSync` 사용. 파일명은 호출자가 정함.

- [ ] **Step 1: 테스트**

```ts
it('round-trips an album with new ids and same content', async () => {
  const a = await createAlbum('경주 여행', 'large')
  const [p1, p2] = await addPhotos(a.id, [imp('1', '2026-11-14T09:00:00'), imp('2', null)])
  await updatePhoto(p1.id, { comment: '첨성대 앞' })
  await updateAlbum(a.id, { photoOrder: [p2.id, p1.id], manuallyOrdered: true })
  const zip = await exportAlbumPackage(a.id)
  const b = await importAlbumPackage(zip)
  expect(b.id).not.toBe(a.id); expect(b.title).toBe('경주 여행'); expect(b.sizePreset).toBe('large'); expect(b.manuallyOrdered).toBe(true)
  const photos = await getPhotos(b.id)
  expect(photos.map(p => p.originalName)).toEqual(['2', '1'])
  expect(photos[1].comment).toBe('첨성대 앞')
  expect(new Uint8Array(await photos[1].printBlob.arrayBuffer())).toEqual(new Uint8Array(await p1.printBlob.arrayBuffer()))
})
it('rejects a corrupted zip without leaving an album behind', async () => {
  await expect(importAlbumPackage(new Blob([new Uint8Array([1, 2, 3, 4])]))).rejects.toThrow()
  expect(await listAlbums()).toEqual([])
})
it('rejects an unknown schema version', async () => {
  const bad = zipSync({ 'album.json': strToU8(JSON.stringify({ schemaVersion: 99, album: {}, photos: [] })) })
  await expect(importAlbumPackage(new Blob([bad]))).rejects.toThrow(/schema/i)
})
```

- [ ] **Step 2: 실패 확인** — Run: `npm test -- package` → FAIL
- [ ] **Step 3: 구현** — 가져오기는 zip 전체를 메모리에서 검증(json 파싱, 버전, photoOrder의 모든 id에 사진 파일 존재)한 뒤에 한 트랜잭션으로 기록.
- [ ] **Step 4: 통과 확인** — Run: `npm test` → PASS
- [ ] **Step 5: Commit**

```bash
git add src/lib/storage/package.ts src/lib/storage/package.test.ts
git commit -m "feat(storage): album package export/import as zip"
```

---

### Task 9: PDF 렌더러

**Files:**
- Create: `src/lib/pdf/draw.ts`, `src/lib/pdf/render.ts`, `scripts/make-fixtures.mjs`, `tests/fixtures/landscape.jpg`, `tests/fixtures/portrait.jpg`
- Test: `src/lib/pdf/render.test.ts`

**Interfaces:**
- Consumes: `Page`, `PlacedPhoto`, `LayoutMetrics`, `titleBox`, `pageNumberBox` (Task 2/3); `createMeasurer`, `fitSingleLine`, `fitLines` (Task 4); `formatCaptured` (Task 5)
- Produces:
```ts
// draw.ts
export const mmToPt = (mm: number) => mm * 72 / 25.4
export function pdfY(pageHmm: number, yMm: number, hMm: number): number   // 상단 기준 mm 박스의 아래변 → pdf-lib 하단 기준 pt
export function underlineYs(box: Box, lines: number): number[]           // 각 띠 바닥에서 1mm 위, 상단 기준 mm
// render.ts
export interface RenderPhoto { jpegBytes: Uint8Array; capturedAt: string | null; comment: string }
export interface RenderInput { title: string; pages: Page[]; photos: Map<string, RenderPhoto>; fontBytes: Uint8Array; metrics: LayoutMetrics }
export async function renderAlbumPdf(input: RenderInput): Promise<Uint8Array>
```
그리기 규칙: 페이지 크기 595.28×841.89pt. 제목: `fitSingleLine(title, titleBox.w, 20, 12)`(null이면 12pt로 그리고 넘치는 부분은 잘림), 왼쪽 정렬, 세로 중앙; 비어 있으면 titleBox 바닥에 밑줄 1개. 쪽수 `"${i+1}/${n}"` 9pt 오른쪽 정렬 #777777. 사진: `embedJpg` 후 `drawImage`를 photo 박스에. 날짜: `formatCaptured` 7pt #777777, dateBox 왼쪽 아래 정렬. 코멘트: 비어 있으면 `underlineYs` 위치에 0.3pt #C8C8C8 선; 있으면 `fitLines(comment, box.w - 2, box.lines, 10, 7)` 결과(null이면 7pt로 앞 줄들만)를 각 밑줄 위치에서 1mm 위 베이스라인으로 그린다. 폰트는 `pdfDoc.registerFontkit(fontkit)` 후 `embedFont(fontBytes, { subset: true })`.

- [ ] **Step 1: 픽스처 생성 스크립트**

`scripts/make-fixtures.mjs`: jpeg-js `encode`로 단색 40×30(landscape), 30×40(portrait) JPEG를 `tests/fixtures/`에 쓴다. Run: `node scripts/make-fixtures.mjs` → 두 파일 생성.

- [ ] **Step 2: 테스트**

```ts
it('renders one A4 page per layout page with subset font', async () => {
  const pages = layoutAlbum([{ id: 'a', aspect: 4 / 3 }, { id: 'b', aspect: 3 / 4 }, { id: 'c', aspect: 4 / 3 }], 'normal')
  const photos = new Map<string, RenderPhoto>([
    ['a', { jpegBytes: landscape, capturedAt: '2026-11-14T10:32:05', comment: '첨성대 앞에서' }],
    ['b', { jpegBytes: portrait, capturedAt: null, comment: '' }],
    ['c', { jpegBytes: landscape, capturedAt: '2026-11-14T11:00:00', comment: '' }],
  ])
  const bytes = await renderAlbumPdf({ title: '경주 여행', pages, photos, fontBytes, metrics: metricsFor('normal') })
  const doc = await PDFDocument.load(bytes)
  expect(doc.getPageCount()).toBe(pages.length)
  const { width, height } = doc.getPage(0).getSize()
  expect(width).toBeCloseTo(595.28, 1); expect(height).toBeCloseTo(841.89, 1)
  expect(bytes.byteLength).toBeLessThan(600_000)   // 서브셋 임베딩이 동작하면 폰트 전체(>1MB)가 들어가지 않음
  if (process.env.WRITE_SAMPLE) writeFileSync('tmp/sample.pdf', bytes)
})
it('underlineYs splits the box into equal bands', () => {
  expect(underlineYs({ x: 0, y: 100, w: 50, h: 18 }, 2)).toEqual([108, 117])
  expect(underlineYs({ x: 0, y: 100, w: 50, h: 30 }, 3)).toEqual([109, 119, 129])
})
it('pdfY flips the axis', () => { expect(pdfY(297, 12, 18)).toBeCloseTo(mmToPt(297 - 12 - 18), 6) })
```

- [ ] **Step 3: 실패 확인** — Run: `npm test -- render` → FAIL
- [ ] **Step 4: 구현** — 위 그리기 규칙대로. `tmp/`를 .gitignore에 추가.
- [ ] **Step 5: 통과 확인** — Run: `npm test` → PASS. Run: `mkdir tmp; $env:WRITE_SAMPLE=1; npm test -- render` 후 `tmp/sample.pdf`를 PDF 뷰어로 열어 제목·날짜·밑줄·사진 위치를 눈으로 확인.
- [ ] **Step 6: Commit**

```bash
git add src/lib/pdf scripts tests/fixtures .gitignore
git commit -m "feat(pdf): render album pages with pdf-lib and subset-embedded Pretendard"
```

---

### Task 10: 앱 골격, 테마, 앨범 목록, 새 앨범 만들기

**Files:**
- Create: `components.json`, `src/components/ui/*`(shadcn: button, dialog, input, textarea, toggle-group, tooltip, progress, sonner, drawer, dropdown-menu), `src/components/albums/AlbumListPage.tsx`, `AlbumCard.tsx`, `NewAlbumDialog.tsx`, `src/components/common/ImportProgressDialog.tsx`, `EmptyState.tsx`
- Modify: `src/App.tsx`(HashRouter), `src/index.css`(테마 토큰), `index.html`(`lang="ko"`, 제목 "포토스크랩", Pretendard `@font-face`는 `fonts/Pretendard-Regular.otf`)

**Interfaces:**
- Consumes: `createAlbum`, `listAlbums`, `deleteAlbum`, `addPhotos` (Task 7), `importFiles` (Task 6)
- Produces: 라우트 `#/` (목록), `#/album/:id` (편집, Task 11에서 채움). `NewAlbumDialog` props `{ open: boolean; onOpenChange(open: boolean): void; onCreated(albumId: string): void }`.

- [ ] **Step 1: shadcn 초기화** — Run: `npx shadcn@latest init -d` 후 `npx shadcn@latest add button dialog input textarea toggle-group tooltip progress sonner drawer dropdown-menu`. `components.json`의 alias가 `@/components`인지 확인.
- [ ] **Step 2: 디자인 방향 정하기** — `frontend-design:frontend-design` 스킬을 불러 이 앱(아이 추억 앨범, 종이 느낌, 한국어)의 색·글꼴·여백 토큰을 `src/index.css`의 `:root`/`.dark` CSS 변수로 정한다. 기본값 shadcn 색을 그대로 두지 않는다. 글꼴은 Pretendard.
- [ ] **Step 3: 앨범 목록 화면** — 카드: 제목(없으면 "제목 없는 앨범"), 사진 수, 수정일, 첫 사진 썸네일 4장 콜라주. 비어 있으면 `EmptyState`("첫 앨범을 만들어 보세요" + 버튼). 카드 메뉴: 삭제(확인 대화상자). "앨범 가져오기" 버튼은 Task 13에서 연결(지금은 비활성).
- [ ] **Step 4: 새 앨범 대화상자** — 제목 입력(비워도 됨), 크기 토글(보통/크게/작게, 기본 보통), 사진 선택 `<input type="file" multiple accept="image/*,.heic,.heif">`. 확인 시 `createAlbum` → `importFiles`(진행 표시 `ImportProgressDialog`: "n/총 · 파일명") → `addPhotos` → 건너뛴 파일이 있으면 토스트 "n개 파일은 사진이 아니어서 건너뛰었어요" → `onCreated(id)`로 편집 화면 이동.
- [ ] **Step 5: 수동 확인** — `npm run dev`. 실제 폰 사진(가로·세로 섞인 JPEG 8장 이상, 가능하면 HEIC 1장과 카카오톡 전달 사진 1장 포함)으로 앨범을 만든다. 확인: 진행 표시 동작, 목록에 카드 표시, 새로고침 후에도 남음, HEIC 변환됨, 카카오톡 사진은 날짜 null. 개발자 도구 Application → IndexedDB에서 Blob 크기가 수백 KB 수준인지 확인.
- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(ui): app shell, theme tokens, album list, new album with photo import"
```

---

### Task 11: 편집 화면 — 상태 저장소, 사진 스트립, 페이지 미리보기

**Files:**
- Create: `src/state/editorStore.ts`, `src/components/editor/EditorPage.tsx`, `TopBar.tsx`, `PhotoStrip.tsx`, `src/components/preview/PageSvg.tsx`, `PagePreviewList.tsx`, `src/lib/font.ts`
- Test: `src/state/editorStore.test.ts`

**Interfaces:**
- Consumes: Task 7 CRUD, `layoutAlbum` (Task 3), `createMeasurer/fitSingleLine/fitLines` (Task 4), `formatCaptured` (Task 5), `underlineYs` (Task 9)
- Produces:
```ts
// font.ts
export async function loadFontBytes(): Promise<Uint8Array>     // fetch(`${import.meta.env.BASE_URL}fonts/Pretendard-Regular.otf`), 메모이즈
// editorStore.ts (Zustand)
export interface EditorState {
  album: Album | null; photos: PhotoRecord[]; thumbUrls: Record<string, string>; loading: boolean
  load(albumId: string): Promise<void>; unload(): void
  setTitle(title: string): void                 // 300ms 디바운스 저장
  setPreset(p: SizePreset): void
  reorder(fromIndex: number, toIndex: number): void   // manuallyOrdered=true, 즉시 저장
  updateComment(id: string, comment: string): void    // 300ms 디바운스 저장
  setCapturedAt(id: string, v: string | null): void
  removePhoto(id: string): Promise<void>
  addFiles(files: File[], onProgress: (p: ImportProgress) => void): Promise<ImportResult>
  resortByTime(): Promise<void>
}
export const useEditorStore: UseBoundStore<StoreApi<EditorState>>
export function selectPages(s: EditorState): Page[]   // layoutAlbum(photos in album.photoOrder, album.sizePreset), 입력이 같으면 같은 참조
// PageSvg.tsx props
{ page: Page; pageCount: number; title: string; photos: Record<string, { thumbUrl: string; capturedAt: string | null; comment: string }>; metrics: LayoutMetrics; measurer: TextMeasurer | null; onPhotoClick?(id: string): void }
```

- [ ] **Step 1: 스토어 테스트** (fake-indexeddb)

```ts
it('load → reorder marks manual and persists', async () => {
  const a = await createAlbum('t', 'normal'); await addPhotos(a.id, [imp('1', '2026-01-01T00:00:00'), imp('2', '2026-01-02T00:00:00')])
  await useEditorStore.getState().load(a.id)
  useEditorStore.getState().reorder(1, 0)
  await new Promise(r => setTimeout(r, 400))
  const saved = (await getAlbum(a.id))!
  expect(saved.manuallyOrdered).toBe(true)
  expect(saved.photoOrder).toEqual(useEditorStore.getState().album!.photoOrder)
  expect(selectPages(useEditorStore.getState())[0].photos.map(p => p.id)).toEqual(saved.photoOrder)
})
it('setPreset changes layout immediately', async () => {
  useEditorStore.getState().setPreset('small')
  expect(useEditorStore.getState().album!.sizePreset).toBe('small')
})
```
(테스트 환경에 `URL.createObjectURL`이 없으면 `thumbUrls` 생성은 `typeof URL.createObjectURL === 'function'`일 때만.)

- [ ] **Step 2: 실패 확인** — Run: `npm test -- editorStore` → FAIL
- [ ] **Step 3: 스토어 구현** — 낙관적 갱신 후 저장. `unload`에서 objectURL revoke.
- [ ] **Step 4: 통과 확인** — Run: `npm test` → PASS
- [ ] **Step 5: `PageSvg`** — `<svg viewBox="0 0 210 297">`: 흰 종이 배경과 연한 그림자, 제목(`fitSingleLine`으로 크기 결정, font-size는 pt→mm 환산), 쪽수, 각 사진 `<image preserveAspectRatio="xMidYMid meet">`, 날짜, 코멘트(텍스트 또는 밑줄, Task 9의 `underlineYs` 재사용). 사진 클릭 → `onPhotoClick`. measurer가 아직 없으면 글자 크기는 최대값으로 그린다.
- [ ] **Step 6: 편집 화면 조립** — `EditorPage`: `TopBar`(뒤로, 제목 input placeholder "제목을 입력하거나 비워 두고 손으로 쓰세요", 크기 토글, 액션 메뉴 자리), 왼쪽 `PhotoStrip`(dnd-kit 세로 정렬, 썸네일, 날짜 없는 사진에 "날짜 없음" 배지, 선택 시 하이라이트), 오른쪽 `PagePreviewList`(페이지들을 세로로, 컨테이너 폭에 맞춰 스케일). 사진 0장이면 `EmptyState`("사진을 추가해 주세요").
- [ ] **Step 7: 수동 확인** — Task 10의 앨범을 연다. 확인: 미리보기가 가로·세로 혼합 줄로 보이고 좌우가 맞음, 드래그로 순서 바꾸면 즉시 반영되고 새로고침 후 유지, 크기 토글 시 줄 수 변화, 코멘트 빈 사진에 밑줄 2~3개 표시.
- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat(editor): store, photo strip with drag ordering, SVG page preview"
```

---

### Task 12: 사진 편집 대화상자, 사진 추가, 시간순 정렬, 삭제

**Files:**
- Create: `src/components/editor/PhotoEditDialog.tsx`
- Modify: `src/components/editor/TopBar.tsx`, `PhotoStrip.tsx`, `EditorPage.tsx`

**Interfaces:**
- Consumes: `useEditorStore` (Task 11), `fitLines` (Task 4), `PlacedPhoto.commentBox/commentLines` (Task 3)
- Produces: `PhotoEditDialog` props `{ photoId: string | null; onClose(): void }`.

- [ ] **Step 1: 코멘트 입력 규칙** — 대화상자에 큰 썸네일, 날짜 `<input type="datetime-local">`(비우면 null, "날짜 없음"), 코멘트 textarea. 입력마다 그 사진의 현재 `commentBox`(폭, 줄 수)로 `fitLines(text, box.w - 2, lines, 10, 7)`를 계산해 `null`이면 마지막 입력을 되돌리고 "칸이 가득 찼어요" 안내를 띄운다(글자 수 제한 대신 실제 맞춤으로 판정). 글자가 10pt 아래로 줄어들면 "글자가 작아져요" 표시.
- [ ] **Step 2: 액션들** — TopBar 메뉴: "사진 추가"(파일 선택 → `addFiles`, 진행 표시, 건너뛴 파일 토스트), "시간순으로 정렬"(확인 대화상자: "직접 바꾼 순서가 사라져요") → `resortByTime`, 대화상자 안 "이 사진 삭제"(확인) → `removePhoto`.
- [ ] **Step 3: 수동 확인** — 코멘트 입력 시 미리보기에 글이 바로 뜨고, 길게 쓰면 글자가 줄다가 막힘. 날짜 입력 후 시간순 정렬 시 제자리로 이동. 사진 추가 후 순서 규칙(수동 정렬 여부)대로 들어감.
- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat(editor): photo edit dialog with fit-checked comments, add/sort/delete actions"
```

---

### Task 13: PDF 저장, 앨범 파일 내보내기·가져오기

**Files:**
- Create: `src/components/editor/ExportMenu.tsx`, `src/lib/download.ts`
- Modify: `TopBar.tsx`, `AlbumListPage.tsx`

**Interfaces:**
- Consumes: `renderAlbumPdf` (Task 9), `loadFontBytes` (Task 11), `exportAlbumPackage/importAlbumPackage` (Task 8), `selectPages`
- Produces: `downloadBlob(blob: Blob, filename: string): void` (`<a download>` 방식; iOS Safari는 공유 시트로 열림).

- [ ] **Step 1: PDF 저장** — 버튼 "PDF 저장"(사진 0장이면 비활성). 진행 대화상자("PDF 만드는 중…"). `RenderInput.photos`는 `printBlob.arrayBuffer()`로 채움. 파일명 `${title || '앨범'}.pdf`. 완료 토스트.
- [ ] **Step 2: 앨범 파일** — 메뉴 "앨범 파일로 내보내기" → `${title || '앨범'}.album.zip`. 목록 화면 "앨범 가져오기" 버튼 활성화 → `.zip` 선택 → `importAlbumPackage` → 성공 시 목록 갱신 + 토스트, 실패 시 토스트 "앨범 파일을 읽을 수 없어요".
- [ ] **Step 3: 수동 확인** — PDF를 열어 미리보기와 같은 배치인지, 한글 제목·코멘트가 깨지지 않는지, 파일 크기가 사진 수에 비례(10장 ≈ 3~5MB)인지. 앨범 zip을 내보낸 뒤 브라우저 IndexedDB를 비우고 가져와 복원되는지.
- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat(export): PDF download and album package export/import"
```

---

### Task 14: 폰 레이아웃, PWA, GitHub Pages 배포

**Files:**
- Create: `.github/workflows/deploy.yml`, `public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png`
- Modify: `vite.config.ts`(VitePWA), `EditorPage.tsx`(반응형), `index.html`(viewport, theme-color)

- [ ] **Step 1: 폰 레이아웃** — 뷰포트 폭 < 768px: 미리보기가 전체 폭, `PhotoStrip`은 하단 고정 버튼 "사진 n장"으로 여는 `Drawer`(가로 스크롤 썸네일, 드래그 정렬 유지). TopBar는 제목 한 줄 + 메뉴 아이콘. 터치 드래그는 dnd-kit `TouchSensor`(delay 150ms).
- [ ] **Step 2: PWA** — `npm i -D vite-plugin-pwa`; `VitePWA({ registerType: 'autoUpdate', manifest: { name: '포토스크랩', short_name: '포토스크랩', lang: 'ko', display: 'standalone', theme_color/background_color는 테마 토큰 }, workbox: { globPatterns: ['**/*.{js,css,html,otf,png,svg}'], maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 } })`. 아이콘은 frontend-design 스킬로 정한 테마에 맞춰 단순 심볼로 만든다.
- [ ] **Step 3: 배포 워크플로** — `deploy.yml`: push to main → Node 22 → `npm ci` → `VITE_BASE=/photo-scrab/ npm run build` → `actions/upload-pages-artifact` + `actions/deploy-pages`. Run: `gh repo create photo-scrab --public --source=. --push`, 저장소 Settings → Pages → Source: GitHub Actions.
- [ ] **Step 4: 확인** — PC Chrome: 주소 열기 → "앱 설치" 가능, 오프라인(개발자 도구 Offline)에서도 켜짐. Android Chrome: 홈 화면 추가 → 폰 앨범에서 사진 10장 선택 → 앨범 생성 → PDF 저장이 동작. iPhone Safari 접근 가능하면 HEIC 사진 가져오기 확인.
- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: responsive mobile layout, PWA manifest, GitHub Pages deploy"
git push
```

---

### Task 15: 인쇄 테스트와 치수 조정

**Files:**
- Modify: `src/lib/layout/metrics.ts`(필요 시), 관련 테스트 기대값
- Modify: `docs/superpowers/specs/2026-12-01-photo-album-design.md` 6.3절(최종 치수 기록)

- [ ] **Step 1: 실제 사진 10~12장 앨범을 "보통"으로 PDF 저장 후 A4 단면 "실제 크기(100%)"로 인쇄.**
- [ ] **Step 2: 자로 확인** — 여백 12mm, 사진 높이 약 65mm, 코멘트 밑줄 간격이 손글씨에 충분한지(어른 손글씨 기준 8mm 이상), 날짜 7pt 가독성, 아이가 보기에 사진 크기가 적절한지.
- [ ] **Step 3: 조정** — 바꿀 값이 있으면 `metrics.ts`의 상수만 바꾸고 Task 2/3 테스트의 기대값을 함께 갱신. `npm test` PASS.
- [ ] **Step 4: 설계 문서 6.3절에 최종 치수 반영 후 Commit**

```bash
git add -A
git commit -m "chore: tune print metrics after physical A4 test"
```
