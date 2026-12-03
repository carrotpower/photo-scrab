import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeftIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** The manual: plain Korean, one screen wide, written for the parent who installs the app and for family who receive it. */
export function HelpPage() {
  return (
    <main className="mx-auto max-w-prose px-4 pb-20 pt-4 sm:px-6 sm:pt-8">
      <div className="mb-6 flex items-center gap-2">
        <Button variant="ghost" size="icon" nativeButton={false} render={<Link to="/" />} aria-label="앨범 목록으로">
          <ArrowLeftIcon />
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">사용법</h1>
      </div>

      <p className="text-sm leading-6 text-muted-foreground">
        사진을 고르면 A4 앨범 PDF가 됩니다. 인쇄해서 클리어파일에 끼우거나 인쇄소에서 제본하세요. 사진과 글은 이 폰 안에만 있고, 어디로도 보내지지 않아요.
      </p>

      <Section title="1. 앱으로 설치하기">
        <Steps>
          <li>갤럭시: <b>크롬</b>으로 주소를 연 뒤 오른쪽 위 <b>⋮ → 홈 화면에 추가</b>(또는 <b>앱 설치</b>)를 누르세요. 삼성 인터넷은 PDF 공유창을 못 열어서 크롬을 권해요.</li>
          <li>아이폰: <b>사파리</b>로 주소를 연 뒤 아래 <b>공유 버튼(네모에 위 화살표) → 홈 화면에 추가</b>를 누르세요.</li>
          <li>설치하면 홈 화면 아이콘으로 열리고, 인터넷이 없어도 되고, 브라우저가 저장 공간을 비울 때 앨범이 지워지지 않아요.</li>
        </Steps>
      </Section>

      <Section title="2. 앨범 만들기">
        <Steps>
          <li>목록에서 <b>새 앨범</b>을 누르고 제목을 씁니다. 비워 두면 종이에 손으로 쓸 밑줄이 나와요.</li>
          <li><b>사진 크기</b>를 고릅니다. 나중에 언제든 바꿀 수 있어요.</li>
          <li><b>사진 고르기</b>로 사진을 한꺼번에 고르고 <b>앨범 만들기</b>를 누릅니다.</li>
        </Steps>
        <Note>사진은 찍은 시간순으로 놓여요. 카톡으로 받은 사진은 찍은 시간이 지워져 있어서 "날짜 없음"으로 맨 뒤에 가요. 사진을 눌러 날짜를 넣으면 제자리로 갑니다.</Note>
      </Section>

      <Section title="3. 사진마다 글 쓰기">
        <Steps>
          <li>미리보기나 아래 사진 줄에서 <b>사진을 누르면</b> 코멘트와 날짜를 쓸 수 있어요.</li>
          <li>코멘트를 비우면 종이에 손글씨용 밑줄이 나와요. 쓰면 그대로 인쇄돼요.</li>
          <li>칸이 차면 더 못 써요. 글이 길면 글자가 조금 작아져요.</li>
        </Steps>
      </Section>

      <Section title="4. 순서 바꾸기 · 빼기 · 더 넣기">
        <Steps>
          <li>폰: 아래 <b>사진 N장 · 순서 바꾸기</b>를 열고, 사진 아래 <b>끌어서 이동</b> 손잡이를 잡아 옮겨요. 사진 자체를 밀면 옆으로 넘어가요.</li>
          <li>PC: 왼쪽 사진을 그대로 끌어서 옮겨요.</li>
          <li>사진의 <b>✕</b>를 누르면 앨범에서 빠져요. 폰의 원본은 그대로예요.</li>
          <li>오른쪽 위 <b>⋮</b> 메뉴에서 <b>사진 추가</b>, <b>시간순으로 정렬</b>을 할 수 있어요.</li>
        </Steps>
      </Section>

      <Section title="5. 사진 크기">
        <Table
          rows={[
            ['작게', '가로 사진 한 줄에 3장, 한 쪽에 9장쯤'],
            ['보통', '가로 사진 한 줄에 2장, 한 쪽에 4장'],
            ['크게', '한 쪽에 2장, 코멘트는 사진 옆에 길게'],
            ['아주 크게', '한 쪽에 1장'],
          ]}
        />
        <Note>세로 사진은 폭이 좁아서 같은 줄에 더 들어가거나 더 크게 나와요. 위 화면 꼭대기(폰은 사진 줄 안)에서 바꾸면 바로 다시 짜여요.</Note>
      </Section>

      <Section title="6. PDF로 저장하기">
        <Steps>
          <li>오른쪽 위 <b>PDF 공유</b>(또는 <b>PDF 저장</b>)를 누르면 PDF가 만들어져요.</li>
          <li><b>공유</b>를 고르면 카톡, 프린터 앱, 파일에 저장 중에 고를 수 있어요.</li>
          <li>삼성 인터넷 브라우저는 공유창을 열지 못해 바로 저장돼요. 파일은 브라우저의 <b>다운로드</b> 목록에 있어요. 1절처럼 크롬으로 설치하면 공유도 돼요.</li>
        </Steps>
      </Section>

      <Section title="7. 인쇄하기">
        <Steps>
          <li>집에서 뽑을 때는 <b>실제 크기(100%)</b>로 인쇄하세요. "용지에 맞춤"을 고르면 작아져요.</li>
          <li>클리어파일에 끼울 거면 그대로 뽑으면 돼요. 사방 여백이 12mm예요.</li>
          <li>제본할 거면 <b>⋮ → 인쇄 방식</b>에서 <b>제본</b>을 고르세요. 묶이는 쪽에 20mm 여백이 생기고 미리보기에 연한 띠로 보여요.</li>
          <li>양면 인쇄로 제본하면 홀수 쪽은 왼쪽, 짝수 쪽은 오른쪽에 여백이 가요. 인쇄소에는 <b>"A4 양면, 긴 쪽 넘김"</b>이라고 말해 주세요.</li>
        </Steps>
      </Section>

      <Section title="8. 표지">
        <Steps>
          <li><b>⋮ → 표지…</b>에서 대표 사진을 고르고 기간과 한 줄(이름 등)을 씁니다. 기간을 비우면 사진 날짜로 채워져요.</li>
          <li><b>표지 PDF 저장</b>을 누르면 본문과 따로 한 쪽짜리 파일이 나와요.</li>
          <li>인쇄소에는 표지 파일과 본문 파일 두 개를 주세요. 표지는 두꺼운 종이에 한 면만 뽑아요.</li>
        </Steps>
      </Section>

      <Section title="9. 앨범 파일로 보관하고 보내기">
        <Steps>
          <li><b>⋮ → 앨범 파일 보내기</b>를 하면 사진과 글이 든 파일 하나가 돼요. 카톡 "나에게 보내기"나 구글 드라이브에 두면 백업이에요.</li>
          <li>받은 쪽은 목록의 <b>앨범 가져오기</b>로 열어 이어서 고칠 수 있어요.</li>
          <li>앨범은 이 폰 안에만 있어요. 폰을 바꾸거나 앱을 지우기 전에 꼭 앨범 파일로 내보내 두세요.</li>
        </Steps>
      </Section>

      <Section title="10. 새 버전 받기">
        <p className="text-sm leading-6">앱을 완전히 닫았다 열면 저절로 새 버전이 돼요. 목록 맨 아래 <b>업데이트 확인</b>을 눌러도 돼요. 버전은 그 옆에 날짜와 시각으로 적혀 있어요.</p>
      </Section>
    </main>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 text-base font-semibold">{title}</h2>
      <div className="grid gap-2">{children}</div>
    </section>
  )
}

function Steps({ children }: { children: ReactNode }) {
  return <ol className="grid list-decimal gap-1.5 pl-5 text-sm leading-6">{children}</ol>
}

function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-md bg-muted px-3 py-2 text-sm leading-6 text-muted-foreground">{children}</p>
}

function Table({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm leading-6">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="font-medium">{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}
