begin;
-- UX-11: fill the demo and keep it looking like the moment after the reset.
--
-- 1. Demo clock. The scenario is written as "N minutes before the reset", so the demo
--    used to drift all day: by evening every open ticket was overdue, and from 00:00
--    to 04:00 KST the dashboard's "오늘" had nothing in it. advance_demo_clock() runs
--    every 10 minutes and moves every timestamp of the seeded tickets forward by the
--    time since its last run, so they keep the age the scenario gave them. A ticket a
--    visitor has worked on (a reply, note, AI run, review, status change...) is released
--    and keeps real time from then on, so the visitor's own entries never end up out of
--    order with the seeded ones.
-- 2. Reply templates. The demo had none, so the template picker and the template admin
--    page were empty. Seven active templates and one inactive one are seeded for the
--    demo admin; templates written by anyone else are kept.
-- 3. Conversations. Six open tickets gain a staff question, a customer follow-up or an
--    internal note, and two tickets move closer to the reset so "오늘" fills right away.
-- 4. Seeded notifications get the time of the event they announce instead of the reset time.

create table if not exists supportflow_private.demo_clock (
  singleton boolean primary key default true check (singleton),
  anchored_at timestamptz not null
);
create table if not exists supportflow_private.demo_frozen_tickets (
  ticket_id uuid primary key references public.tickets(id) on delete cascade
);
alter table supportflow_private.demo_clock enable row level security;
alter table supportflow_private.demo_frozen_tickets enable row level security;
revoke all on supportflow_private.demo_clock from public,anon,authenticated;
revoke all on supportflow_private.demo_frozen_tickets from public,anon,authenticated;

create or replace function supportflow_private.rebuild_demo_scenario()
returns text language plpgsql security definer set search_path='' as $fn$
declare
  demo_customer uuid;
  demo_agent uuid;
  demo_admin uuid;
  customers uuid[];
  agents uuid[];
  prompt uuid;
  base timestamptz := now();
  item jsonb;
  msg jsonb;
  ai jsonb;
  v_ticket uuid;
  v_reply uuid;
  v_analysis uuid;
  v_customer uuid;
  v_assignee uuid;
  v_staff uuid;
  v_staff_role public.user_role;
  created timestamptz;
  at_time timestamptz;
  last_activity timestamptz;
  last_customer_at timestamptz;
  analyzed_order bigint;
  ticket_count integer := 0;
  scenario jsonb := $json$[
  {"c":0,"a":"demo","cat":"billing","p":"urgent","s":"open","age":320,"unread":true,
   "t":"결제 후에도 프로 플랜이 적용되지 않아요",
   "body":"오늘 오전에 프로 플랜 연간 결제를 완료했는데 워크스페이스가 계속 무료 플랜으로 표시됩니다. 결제 영수증은 메일로 받았습니다. 팀원 12명이 프로 기능을 써야 해서 급합니다.",
   "m":[{"k":"customer","at":200,"text":"아직도 무료 플랜으로 나옵니다. 오늘 오후 고객사 미팅 전에 꼭 해결돼야 해요."}],
   "ai":{"sent":"negative","urg":"critical","intent":"billing_issue","prio":"urgent","conf":0.82,"review":true,
     "sum":"연간 결제 완료 후에도 플랜이 무료로 표시되어 팀 전체가 프로 기능을 쓰지 못하는 상황","why":"결제 완료 후 권한 미반영, 같은 내용의 재문의, 업무 차질 언급이 있어 긴급도가 매우 높습니다. 결제 관련 문의라 사람이 확인해야 합니다.",
     "draft":"안녕하세요, 불편을 드려 죄송합니다. 결제 내역을 확인해 플랜 적용 상태를 바로 점검하겠습니다. 확인을 위해 결제에 사용하신 이메일 주소를 알려 주시면 30분 안에 다시 안내드리겠습니다.",
     "tags":["billing-issue","repeat-contact","priority-review"],"esc":"결제 완료 후 플랜 미적용과 반복 문의가 함께 감지되었습니다."}},
  {"c":1,"a":"demo","cat":"technical","p":"high","s":"open","age":430,
   "t":"SSO 로그인 후 무한 리다이렉트가 발생합니다",
   "body":"Okta로 SSO 로그인하면 로그인 화면과 대시보드 사이를 계속 오갑니다. 어제까지는 정상이었고 저희 쪽 설정은 바꾸지 않았습니다. 크롬, 엣지 모두 같습니다.",
   "m":[{"k":"note","at":60,"text":"IdP 메타데이터 인증서가 어제 갱신된 것으로 보임. 엔지니어링 채널에 공유했고 고객에게 인증서 지문 확인 요청 예정."},
        {"k":"staff","at":75,"text":"안녕하세요. 확인을 위해 Okta 관리 화면에서 SupportFlow 앱의 서명 인증서 지문을 알려 주실 수 있을까요? 어제 인증서가 갱신된 것으로 보여 함께 점검하겠습니다."},
        {"k":"customer","at":190,"text":"보안팀에 물어보니 어제 오후에 인증서가 자동 갱신됐다고 합니다. 지문은 4F:2A:7D:…:9C입니다. 새 메타데이터 파일을 다시 올려야 하나요?"}],
   "ai":{"sent":"neutral","urg":"high","intent":"bug_report","prio":"high","conf":0.88,"review":false,"ok":true,
     "sum":"Okta 인증서 자동 갱신 이후 SSO 로그인 무한 리다이렉트, 고객이 새 인증서 지문을 전달함","why":"설정 변경 없이 하루 사이 발생한 로그인 장애로 업무 영향이 큽니다. 원인이 확인되었고 위험 표현은 없어 검토 없이 처리할 수 있습니다.",
     "draft":"확인해 주셔서 감사합니다. 인증서 갱신이 원인으로 보입니다. Okta에서 새 메타데이터 XML을 내려받아 설정 > 보안 > SSO에 업로드해 주시면 바로 정상화됩니다. 업로드 후에도 같은 현상이 있으면 알려 주세요.",
     "tags":["bug-report"],"esc":null}},
  {"c":2,"a":"demo","cat":"billing","p":"medium","s":"open","age":180,
   "t":"청구서에 사업자등록번호를 추가하고 싶어요",
   "body":"다음 달 청구서부터 회사 사업자등록번호와 담당자 이메일이 함께 표기되면 좋겠습니다. 어디서 설정하면 되나요?",
   "m":[{"k":"customer","at":95,"text":"참고로 다음 주 월요일 결제분부터 반영되면 좋겠습니다. 그날이 회계 마감이라서요."}],
   "ai":{"sent":"neutral","urg":"low","intent":"billing_issue","prio":"medium","conf":0.91,"review":false,
     "sum":"청구서에 사업자등록번호와 담당자 이메일을 표기하는 방법 문의","why":"설정 방법을 묻는 일반 결제 문의입니다. 위험 신호가 없습니다.",
     "draft":"안녕하세요. 설정 > 결제 정보 > 청구서 정보에서 사업자등록번호와 수신 이메일을 입력하시면 다음 청구서부터 반영됩니다. 입력 후 저장 버튼을 눌러 주세요.",
     "tags":["billing-issue"],"esc":null}},
  {"c":3,"a":"demo","cat":"technical","p":"high","s":"open","age":2900,"from":2700,"unread":true,
   "t":"CSV 내보내기 파일의 한글이 깨집니다",
   "body":"문의 목록을 CSV로 내보내면 엑셀에서 한글이 모두 깨져서 보입니다. 보고서를 매주 만들어야 해서 확인 부탁드립니다.",
   "m":[{"k":"staff","at":300,"text":"안녕하세요. 엑셀에서 데이터 > 텍스트/CSV 가져오기로 열고 파일 원본을 '65001: 유니코드(UTF-8)'로 선택하면 한글이 정상 표시됩니다. 해결되지 않으면 다시 알려 주세요."},
        {"k":"customer","at":2700,"text":"말씀하신 방법으로도 깨지고, 맥 Numbers에서도 같습니다. 다른 팀원 PC에서도 동일해요."}],
   "ai":{"sent":"negative","urg":"high","intent":"bug_report","prio":"high","conf":0.84,"review":false,
     "sum":"안내한 UTF-8 가져오기 방법으로도 CSV 한글이 깨지는 문제가 계속됨","why":"안내 이후에도 같은 문제가 재발해 고객 불만이 커지고 있습니다. 여러 환경에서 재현되어 제품 결함 가능성이 높습니다.",
     "draft":"다시 확인해 주셔서 감사합니다. 여러 환경에서 동일하게 재현된다면 내보내기 파일 인코딩 문제일 가능성이 큽니다. 개발팀에 재현 정보를 전달했고, 임시로 XLSX 형식 내보내기를 이용하시면 한글이 정상 표시됩니다.",
     "tags":["bug-report","repeat-contact"],"esc":null}},
  {"c":4,"a":"demo","cat":"product","p":"low","s":"open","age":600,
   "t":"다크 모드에서 차트 범례가 잘 안 보여요",
   "body":"다크 모드로 쓰고 있는데 리포트 화면의 차트 범례 글자가 배경과 비슷한 색이라 거의 보이지 않습니다. 개선 가능할까요?",
   "ai":{"sent":"neutral","urg":"low","intent":"feature_request","prio":"low","conf":0.86,"review":false,
     "sum":"다크 모드 리포트 차트 범례의 대비가 낮아 읽기 어렵다는 개선 요청","why":"사용성 개선 요청으로 긴급하지 않습니다.",
     "draft":"좋은 의견 감사합니다. 다크 모드 차트 범례 대비 문제를 디자인팀에 전달했습니다. 개선되면 업데이트 소식으로 안내드리겠습니다.",
     "tags":["feature-request"],"esc":null}},
  {"c":5,"a":"demo","cat":"account","p":"medium","s":"open","age":240,
   "t":"계약 해지하면 데이터는 언제 삭제되나요?",
   "body":"다음 분기에 서비스 해지를 검토하고 있습니다. 해지하면 저장된 고객 문의와 첨부파일이 언제 삭제되는지, 삭제 전에 전체 백업을 받을 수 있는지 알고 싶습니다.",
   "ai":{"sent":"neutral","urg":"medium","intent":"cancellation_request","prio":"medium","conf":0.62,"review":true,
     "sum":"해지 시 데이터 보존 기간과 삭제 전 백업 가능 여부 문의","why":"해지와 개인정보 삭제 정책이 포함되어 있고 신뢰도가 기준보다 낮습니다. 정책 확인 후 답변해야 합니다.",
     "draft":"안녕하세요. 해지 후 데이터는 30일간 보관된 뒤 삭제되며, 그 전에 설정 > 데이터 내보내기에서 전체 백업을 받으실 수 있습니다. 정확한 보존 기간은 계약 조건에 따라 다를 수 있어 담당자가 한 번 더 확인해 안내드리겠습니다.",
     "tags":["cancellation-request","needs-human-review"],"esc":"해지·데이터 삭제 정책 문의는 계약 조건 확인이 필요합니다."}},
  {"c":6,"a":"demo","cat":"account","p":"medium","s":"resolved","age":4320,
   "t":"팀원 초대 메일이 오지 않습니다",
   "body":"새로 입사한 팀원 3명을 초대했는데 초대 메일을 받지 못했다고 합니다. 회사 메일은 구글 워크스페이스를 씁니다.",
   "m":[{"k":"staff","at":45,"text":"안녕하세요. 초대 메일이 스팸함이나 '프로모션' 탭으로 분류되는 경우가 있습니다. 확인 후에도 없으면 구성원 화면에서 초대 다시 보내기를 눌러 주세요."},
        {"k":"customer","at":120,"text":"프로모션 탭에 있었네요. 모두 가입했습니다. 감사합니다!"},
        {"k":"staff","at":150,"text":"해결되어 다행입니다. 회사 메일 관리자에게 noreply@supportflow.app을 허용 목록에 추가해 달라고 하시면 앞으로 바로 받을 수 있습니다.","fb":{"helpful":true,"at":400,"comment":"빠르게 해결해 주셔서 감사합니다."}}],
   "ai":{"sent":"neutral","urg":"medium","intent":"account_help","prio":"medium","conf":0.9,"review":false,"ok":true,"after":"customer",
     "sum":"초대 메일 미수신 문제가 프로모션 탭 확인으로 해결됨","why":"계정 도움 요청이며 해결되었습니다.","draft":null,"tags":["account-help"],"esc":null}},
  {"c":7,"a":"demo","cat":"technical","p":"high","s":"resolved","age":2880,
   "t":"API 호출 시 429 오류가 자주 납니다",
   "body":"야간 배치로 문의 데이터를 동기화하는데 새벽 2시쯤 429 Too Many Requests 오류가 반복됩니다. 호출량 제한이 어떻게 되나요?",
   "m":[{"k":"staff","at":90,"text":"안녕하세요. 현재 플랜의 API 제한은 분당 120회입니다. 응답 헤더의 Retry-After 값만큼 기다린 뒤 재시도하도록 배치를 조정하시면 오류 없이 동기화할 수 있습니다. 예제 코드를 함께 첨부드립니다.","fb":{"helpful":true,"at":600,"comment":""}}],
   "ai":{"sent":"neutral","urg":"high","intent":"bug_report","prio":"high","conf":0.87,"review":false,"ok":true,
     "sum":"야간 동기화 배치에서 API 호출 제한(429) 오류가 반복됨","why":"운영 배치 실패로 데이터 동기화에 영향이 있습니다.",
     "draft":"안녕하세요. 분당 호출 제한을 넘으면 429 오류가 발생합니다. Retry-After 헤더 값만큼 대기 후 재시도하도록 설정해 주세요.","tags":["bug-report"],"esc":null}},
  {"c":0,"a":"demo","cat":"billing","p":"low","s":"resolved","age":7200,
   "t":"세금계산서 발행일을 변경할 수 있나요?",
   "body":"회계 마감 일정 때문에 세금계산서를 매월 말일에 받고 싶습니다. 발행일 변경이 가능한가요?",
   "m":[{"k":"staff","at":180,"text":"안녕하세요. 결제 정보 화면에서 세금계산서 발행 기준을 '매월 말일'로 바꾸실 수 있습니다. 다음 달 발행분부터 적용됩니다."}],
   "ai":{"sent":"neutral","urg":"low","intent":"question","prio":"low","conf":0.93,"review":false,"ok":true,
     "sum":"세금계산서 발행일을 매월 말일로 바꾸는 방법 문의","why":"단순 설정 문의입니다.","draft":null,"tags":["question"],"esc":null}},
  {"c":2,"a":"demo","cat":"product","p":"low","s":"closed","age":10080,
   "t":"베타 기능 신청은 어디서 하나요?",
   "body":"업데이트 소식에서 본 AI 답변 추천 베타를 써 보고 싶습니다. 신청 방법을 알려 주세요.",
   "m":[{"k":"staff","at":240,"text":"관심 가져 주셔서 감사합니다. 설정 > 실험실 메뉴에서 베타 기능을 켤 수 있습니다. 사용해 보시고 의견을 남겨 주세요."}]},
  {"c":"demo","a":"demo","cat":"billing","p":"high","s":"open","age":90,"unread":true,
   "t":"결제가 두 번 청구됐어요",
   "body":"이번 달 구독료가 카드에서 두 번 빠져나갔습니다. 카드사 앱에 같은 금액이 2건 보입니다. 한 건은 환불해 주세요.",
   "ai":{"sent":"negative","urg":"high","intent":"refund_request","prio":"high","conf":0.79,"review":true,
     "sum":"이번 달 구독료 이중 청구로 한 건 환불 요청","why":"이중 결제와 환불 요청이 포함되어 있어 결제 내역 확인 후 사람이 답변해야 합니다.",
     "draft":"안녕하세요, 이중 청구로 불편을 드려 죄송합니다. 결제 내역을 확인해 중복 결제 1건을 바로 취소 요청하겠습니다. 카드사에 따라 환불 반영까지 3~5영업일이 걸릴 수 있습니다.",
     "tags":["refund-request","billing-issue"],"esc":"이중 결제·환불 요청은 결제 내역 확인이 필요합니다."}},
  {"c":"demo","a":"demo","cat":"account","p":"low","s":"resolved","age":210,"unread":true,
   "t":"알림 메일을 받을 주소를 바꾸고 싶어요",
   "body":"퇴사한 직원 메일로 알림이 가고 있습니다. 알림 수신 주소를 제 메일로 바꾸고 싶어요.",
   "m":[{"k":"staff","at":120,"text":"안녕하세요. 설정 > 알림에서 수신 주소를 변경하실 수 있습니다. 변경 후 확인 메일의 링크를 누르면 바로 적용됩니다. 진행하시다 막히는 부분이 있으면 알려 주세요."}],
   "ai":{"sent":"neutral","urg":"low","intent":"account_help","prio":"low","conf":0.92,"review":false,"ok":true,
     "sum":"알림 수신 이메일 주소 변경 방법 문의","why":"계정 설정 문의로 위험 신호가 없습니다.","draft":null,"tags":["account-help"],"esc":null}},
  {"c":4,"a":0,"cat":"technical","p":"high","s":"open","age":120,
   "t":"모바일 앱에서 파일 업로드가 실패합니다",
   "body":"아이폰 앱에서 사진을 첨부하면 '업로드 실패'가 뜹니다. 와이파이와 LTE 모두 같고, PC에서는 정상입니다.",
   "m":[{"k":"note","at":30,"text":"iOS에서 HEIC 사진 변환 오류 제보가 이번 주 세 번째. 모바일팀 이슈에 이 문의도 연결함."}],
   "ai":{"sent":"neutral","urg":"high","intent":"bug_report","prio":"high","conf":0.84,"review":false,
     "sum":"iOS 앱에서만 사진 첨부 업로드가 실패하는 문제","why":"특정 플랫폼에서 재현되는 오류 신고입니다.",
     "draft":"안녕하세요. 앱 버전과 iOS 버전을 알려 주시면 재현해 보겠습니다. 임시로 웹 브라우저에서 첨부해 주시면 정상 업로드됩니다.","tags":["bug-report"],"esc":null}},
  {"c":1,"a":0,"cat":"billing","p":"low","s":"resolved","age":5000,
   "t":"연간 결제로 바꾸면 할인되나요?",
   "body":"현재 월간 결제 중인데 연간 결제로 전환하면 할인이 있는지, 남은 기간은 어떻게 정산되는지 궁금합니다.",
   "m":[{"k":"staff","at":60,"text":"안녕하세요. 연간 결제는 월간 대비 17% 할인되며, 남은 월간 이용 기간은 일할 계산해 첫 연간 결제에서 차감됩니다.","fb":{"helpful":true,"at":300,"comment":"설명이 명확했어요."}}],
   "ai":{"sent":"positive","urg":"low","intent":"question","prio":"low","conf":0.93,"review":false,"ok":true,
     "sum":"월간에서 연간 결제로 전환 시 할인과 정산 방식 문의","why":"일반 결제 문의입니다.","draft":null,"tags":["question"],"esc":null}},
  {"c":6,"a":0,"cat":"account","p":"medium","s":"open","age":300,
   "t":"관리자 권한을 다른 사람에게 넘기고 싶어요",
   "body":"제가 다음 주에 부서를 옮기게 되어 워크스페이스 소유자 권한을 팀장님께 넘기려고 합니다. 절차를 알려 주세요.",
   "ai":{"sent":"neutral","urg":"medium","intent":"account_help","prio":"medium","conf":0.88,"review":false,
     "sum":"워크스페이스 소유자 권한 이전 절차 문의","why":"계정 권한 변경 문의로 본인 확인 절차 안내가 필요합니다.",
     "draft":"안녕하세요. 설정 > 구성원에서 팀장님 계정을 관리자로 지정한 뒤 '소유자 이전'을 누르시면 됩니다. 이전 후에는 되돌릴 수 없으니 확인 후 진행해 주세요.","tags":["account-help"],"esc":null}},
  {"c":3,"a":0,"cat":"product","p":"low","s":"closed","age":8000,
   "t":"서비스 잘 쓰고 있어요",
   "body":"도입한 지 3개월 됐는데 응답 시간이 눈에 띄게 줄었습니다. 특히 답변 템플릿 기능이 정말 유용해요. 감사합니다.",
   "m":[{"k":"staff","at":200,"text":"따뜻한 말씀 감사합니다. 팀에 꼭 전하겠습니다. 앞으로도 불편한 점이나 바라는 기능이 있으면 편하게 알려 주세요."}],
   "ai":{"sent":"positive","urg":"low","intent":"praise","prio":"low","conf":0.95,"review":false,"ok":true,
     "sum":"도입 3개월 후 응답 시간 단축과 답변 템플릿 기능에 대한 칭찬","why":"긍정적인 피드백으로 별도 조치가 필요하지 않습니다.","draft":null,"tags":["praise"],"esc":null}},
  {"c":5,"a":0,"cat":"technical","p":"urgent","s":"open","age":45,
   "t":"다른 회사 고객 정보가 보인다는 제보가 있습니다",
   "body":"저희 상담원이 검색 결과에서 저희 고객이 아닌 이름과 연락처를 봤다고 합니다. 개인정보 유출일 수 있어 매우 걱정됩니다. 바로 확인 부탁드립니다.",
   "ai":{"sent":"negative","urg":"critical","intent":"bug_report","prio":"urgent","conf":0.74,"review":true,
     "sum":"검색 결과에 다른 고객사의 개인정보가 노출되었다는 제보","why":"개인정보 유출 가능성이 있는 보안 사안입니다. 즉시 사람이 확인하고 보안 담당자에게 전달해야 합니다.",
     "draft":"제보해 주셔서 감사합니다. 보안 담당자가 즉시 확인을 시작했습니다. 확인을 위해 해당 화면의 시각과 검색어를 알려 주시고, 확인 전까지 해당 정보는 외부에 공유하지 말아 주세요.",
     "tags":["bug-report","priority-review"],"esc":"개인정보 노출 가능성이 있는 보안 제보입니다."}},
  {"c":7,"a":0,"cat":"technical","p":"medium","s":"resolved","age":3000,
   "t":"웹훅이 두 번씩 호출됩니다",
   "body":"문의가 생성될 때 웹훅이 같은 내용으로 두 번 호출되어 저희 시스템에 중복 데이터가 생깁니다.",
   "m":[{"k":"staff","at":120,"text":"안녕하세요. 웹훅 설정 화면에 같은 URL이 두 번 등록되어 있는지 확인해 주세요. 중복 등록이 원인인 경우가 많습니다.","fb":{"helpful":false,"at":400,"comment":"중복 등록은 없었습니다. 여전히 두 번씩 호출돼요."}},
        {"k":"customer","at":401,"text":"중복 등록은 없었습니다. 여전히 두 번씩 호출돼요."},
        {"k":"staff","at":900,"text":"확인 결과 재시도 로직이 성공 응답을 놓친 경우 한 번 더 호출하고 있었습니다. 오늘 배포로 수정했고, 이벤트 ID로 중복을 거를 수 있도록 헤더에 X-Event-Id를 추가했습니다."}],
   "ai":{"sent":"negative","urg":"medium","intent":"bug_report","prio":"medium","conf":0.8,"review":false,"ok":true,"after":"customer",
     "sum":"웹훅 중복 호출이 설정 확인 후에도 계속됨","why":"안내 후에도 재발한 오류 신고입니다.","draft":null,"tags":["bug-report","repeat-contact"],"esc":null}},
  {"c":2,"a":1,"cat":"billing","p":"medium","s":"open","age":400,
   "t":"영수증 메일을 회계팀에도 보내고 싶어요",
   "body":"결제 영수증이 대표 메일로만 오는데 회계팀 공용 메일로도 함께 받을 수 있을까요?",
   "ai":{"sent":"neutral","urg":"low","intent":"billing_issue","prio":"medium","conf":0.9,"review":false,
     "sum":"결제 영수증 수신자에 회계팀 메일 추가 요청","why":"결제 설정 문의입니다.",
     "draft":"안녕하세요. 결제 정보 > 영수증 수신자에 회계팀 메일을 추가하시면 다음 결제부터 함께 발송됩니다.","tags":["billing-issue"],"esc":null}},
  {"c":0,"a":1,"cat":"technical","p":"high","s":"open","age":380,
   "t":"어제부터 대시보드 로딩이 30초 넘게 걸려요",
   "body":"어제 오후부터 대시보드를 열 때마다 30초 이상 걸립니다. 다른 화면은 괜찮아요. 문의가 많은 시간이라 업무에 지장이 있습니다.",
   "m":[{"k":"staff","at":40,"text":"안녕하세요. 로딩 지연을 확인하겠습니다. 워크스페이스 주소와 주로 느려지는 시간대를 알려 주시겠어요?"},
        {"k":"customer","at":160,"text":"워크스페이스는 hanbit-commerce이고, 오전 9시에서 11시 사이에 특히 느립니다. 문의 목록은 빠른데 대시보드만 그래요."}],
   "ai":{"sent":"negative","urg":"high","intent":"bug_report","prio":"high","conf":0.81,"review":false,
     "sum":"오전 업무 시간대에 대시보드만 30초 이상 걸리는 성능 문제, 고객이 워크스페이스와 시간대를 전달함","why":"업무 시간대 성능 저하로 영향이 크고, 재현 조건이 구체적으로 확인되었습니다.",
     "draft":"알려 주셔서 감사합니다. 오전 시간대에 대시보드 집계가 늦어지는 것을 확인했고 엔지니어링팀이 개선 작업을 시작했습니다. 그동안은 문의 목록 화면의 필터로 지연 없이 확인하실 수 있습니다.","tags":["bug-report"],"esc":null}},
  {"c":1,"a":1,"cat":"account","p":"medium","s":"resolved","age":40,
   "t":"비밀번호 재설정 링크가 만료됐다고 나와요",
   "body":"비밀번호 재설정 메일의 링크를 누르면 바로 '만료된 링크'라고 나옵니다.",
   "m":[{"k":"staff","at":25,"text":"재설정 링크는 발송 후 30분간 유효하고, 새로 요청하면 이전 링크는 만료됩니다. 가장 최근에 받은 메일의 링크로 다시 시도해 주세요."}],
   "ai":{"sent":"neutral","urg":"medium","intent":"account_help","prio":"medium","conf":0.89,"review":false,"ok":true,
     "sum":"비밀번호 재설정 링크가 만료되었다고 표시되는 문제","why":"계정 접근 문의입니다.","draft":null,"tags":["account-help"],"esc":null}},
  {"c":3,"a":1,"cat":"product","p":"low","s":"open","age":900,
   "t":"API 문서에 예제 코드가 더 있으면 좋겠어요",
   "body":"API 문서가 잘 정리되어 있지만 파이썬, 자바스크립트 예제가 몇 개 더 있으면 연동이 훨씬 수월할 것 같습니다.",
   "ai":{"sent":"positive","urg":"low","intent":"feature_request","prio":"low","conf":0.9,"review":false,
     "sum":"API 문서에 파이썬·자바스크립트 예제 추가 요청","why":"문서 개선 요청입니다.",
     "draft":"좋은 의견 감사합니다. 자주 쓰는 연동 시나리오 위주로 예제를 추가하도록 문서팀에 전달했습니다.","tags":["feature-request"],"esc":null}},
  {"c":4,"a":1,"cat":"refund","p":"medium","s":"closed","age":9000,
   "t":"연간 플랜을 잘못 결제했어요. 환불 부탁드립니다",
   "body":"월간 플랜을 선택하려다 연간 플랜을 결제했습니다. 사용하지 않았으니 환불해 주세요.",
   "m":[{"k":"staff","at":180,"text":"안녕하세요. 결제 후 7일 이내 미사용 건이라 전액 환불 처리했습니다. 카드사에 따라 3~5영업일 안에 반영됩니다. 월간 플랜으로 다시 구독하실 수 있습니다.","fb":{"helpful":true,"at":500,"comment":"처리가 빨라서 좋았습니다."}}],
   "ai":{"sent":"neutral","urg":"medium","intent":"refund_request","prio":"medium","conf":0.85,"review":true,"ok":true,
     "sum":"연간 플랜 오결제로 미사용 전액 환불 요청","why":"환불 요청이라 정책 확인이 필요했습니다.","draft":null,"tags":["refund-request"],"esc":null}},
  {"c":6,"a":1,"cat":"technical","p":"medium","s":"resolved","age":3500,
   "t":"엑셀 업로드 시 날짜 형식 오류가 나요",
   "body":"고객 목록을 엑셀로 올리면 날짜 칸에서 '형식 오류'가 납니다. 2026-01-05처럼 입력했습니다.",
   "m":[{"k":"staff","at":100,"text":"엑셀에서 날짜 칸이 '날짜' 형식이면 내부 숫자로 저장됩니다. 칸 서식을 '텍스트'로 바꾼 뒤 다시 입력하거나, 템플릿 파일을 내려받아 사용해 주세요."}],
   "ai":{"sent":"neutral","urg":"medium","intent":"bug_report","prio":"medium","conf":0.86,"review":false,"ok":true,
     "sum":"엑셀 업로드 시 날짜 칸 형식 오류","why":"데이터 가져오기 오류 문의입니다.","draft":null,"tags":["bug-report"],"esc":null}},
  {"c":7,"a":null,"cat":"complaint","p":"urgent","s":"open","age":150,
   "t":"같은 오류가 세 번째입니다. 법적 대응도 검토하겠습니다",
   "body":"지난달부터 같은 동기화 오류로 벌써 세 번째 문의합니다. 매번 해결됐다고 하는데 또 발생했습니다. 이번에도 해결되지 않으면 계약 해지와 법적 대응을 검토하겠습니다.",
   "m":[{"k":"note","at":20,"text":"이전 두 번의 동기화 오류 문의 기록을 확인함. 엔지니어링 리드에게 원인 분석을 요청했고, 고객 답변 전에 관리자 검토 필요."}],
   "ai":{"sent":"negative","urg":"critical","intent":"complaint","prio":"urgent","conf":0.77,"review":true,
     "sum":"동기화 오류 세 번째 재발로 계약 해지와 법적 대응을 언급한 불만","why":"반복 불만, 해지 의사, 법적 대응 언급이 있어 관리자 확인이 필요합니다.",
     "draft":"반복되는 오류로 큰 불편을 드려 진심으로 죄송합니다. 이번 건은 담당 엔지니어와 관리자가 직접 원인을 확인하고 있으며, 오늘 안에 원인과 재발 방지 계획을 정리해 안내드리겠습니다.",
     "tags":["repeat-contact","priority-review","needs-human-review"],"esc":"반복 불만과 법적 대응 언급이 감지되었습니다."}},
  {"c":5,"a":null,"cat":"billing","p":"medium","s":"open","age":200,
   "t":"가격 페이지의 부가세 표기가 헷갈려요",
   "body":"가격 페이지의 금액이 부가세 포함인지 별도인지 표시가 없어서 견적서를 만들기 어렵습니다.",
   "ai":{"sent":"neutral","urg":"low","intent":"question","prio":"medium","conf":0.87,"review":false,
     "sum":"가격 페이지 금액의 부가세 포함 여부 문의","why":"단순 결제 정보 문의입니다.",
     "draft":"안녕하세요. 가격 페이지 금액은 부가세 별도입니다. 견적서가 필요하시면 결제 정보 화면에서 바로 내려받으실 수 있습니다.","tags":["question"],"esc":null}},
  {"c":1,"a":null,"cat":"technical","p":"high","s":"open","age":260,
   "t":"데이터 내보내기가 중간에 멈춥니다",
   "body":"전체 데이터 내보내기를 누르면 진행률 60%에서 더 이상 진행되지 않습니다. 세 번 시도했습니다."},
  {"c":3,"a":null,"cat":"account","p":"low","s":"open","age":14,
   "t":"팀 이름은 어디서 바꾸나요?",
   "body":"조직 개편으로 팀 이름을 바꿔야 하는데 메뉴를 찾지 못했습니다.",
   "ai":{"sent":"neutral","urg":"low","intent":"account_help","prio":"low","conf":0.92,"review":false,
     "sum":"팀 이름 변경 메뉴 위치 문의","why":"간단한 설정 문의입니다.",
     "draft":"안녕하세요. 설정 > 팀 > 팀 정보에서 이름을 바꾸실 수 있습니다. 관리자 권한이 필요합니다.","tags":["account-help"],"esc":null}},
  {"c":0,"a":null,"cat":"product","p":"medium","s":"open","age":500,
   "t":"외부 게스트에게 읽기 전용 권한을 줄 수 있나요?",
   "body":"협력사 담당자에게 특정 문의만 읽기 전용으로 보여 주고 싶습니다. 게스트 권한 같은 기능이 있나요?",
   "m":[{"k":"note","at":100,"text":"게스트 권한이 엔터프라이즈 로드맵에 있는지 제품팀에 확인 중. 확정 전까지 출시 시점은 약속하지 않기."}],
   "ai":{"sent":"neutral","urg":"medium","intent":"feature_request","prio":"medium","conf":0.58,"review":true,
     "sum":"협력사 게스트에게 일부 문의를 읽기 전용으로 공유하는 기능 문의","why":"제품 기능 여부가 불분명해 신뢰도가 낮습니다. 기능 범위를 확인한 뒤 답변해야 합니다.",
     "draft":"안녕하세요. 현재는 게스트 읽기 전용 권한을 제공하지 않습니다. 대신 문의 내용을 PDF로 내보내 공유하실 수 있습니다. 게스트 권한은 요청으로 등록해 두겠습니다.",
     "tags":["feature-request","needs-human-review"],"esc":"신뢰도가 기준보다 낮습니다."}}
  ]$json$::jsonb;
begin
  select id into demo_customer from public.profiles where lower(email)='customer@test.com';
  select id into demo_agent from public.profiles where lower(email)='agent@test.com';
  select id into demo_admin from public.profiles where lower(email)='admin@test.com';
  if demo_customer is null or demo_agent is null or demo_admin is null then
    return 'skipped: demo accounts not found';
  end if;

  select coalesce(array_agg(id order by email), '{}') into customers from public.profiles
    where email like '%@persona.supportflow.test' and role='customer';
  if cardinality(customers)=0 then customers := array[demo_customer]; end if;

  -- Visitors share these accounts, so replace everything the demo customers own.
  delete from public.tickets t where t.customer_id=demo_customer or t.customer_id=any(customers);

  -- Restore demo roles a visitor may have changed through user management.
  update public.profiles set role='customer' where id=demo_customer and role<>'customer';
  update public.profiles set role='agent' where id=demo_agent and role<>'agent';
  update public.profiles set role='admin' where id=demo_admin and role<>'admin';
  select coalesce(array_agg(id order by email), '{}') into agents from public.profiles
    where email like '%@persona.supportflow.test' and role='agent';

  -- Reply templates: replace the ones the demo admin owns (visitors may have edited
  -- or deleted them) and keep templates written by anyone else.
  delete from supportflow_private.reply_template_events e
    using public.reply_templates t where e.template_id=t.id and t.created_by=demo_admin;
  delete from public.reply_templates t where t.created_by=demo_admin;
  insert into public.reply_templates(id,title,category,content,is_active,created_by,updated_by,created_at,updated_at)
  select gen_random_uuid(), x.title, x.category, x.content, x.active, demo_admin, demo_admin,
    base - make_interval(days => x.days), base - make_interval(days => x.days)
  from (values
    ('이중 결제 환불 안내','결제','안녕하세요, 이중 청구로 불편을 드려 죄송합니다. 결제 내역을 확인해 중복 결제 1건을 취소 요청했습니다. 카드사에 따라 환불 반영까지 3~5영업일이 걸릴 수 있으며, 처리 결과는 이 문의로 다시 안내드리겠습니다.',true,40),
    ('결제 후 플랜 미반영 확인','결제','안녕하세요. 결제는 정상적으로 확인되었습니다. 플랜 적용이 늦어지는 경우 로그아웃 후 다시 로그인하면 바로 반영됩니다. 그래도 무료 플랜으로 보이면 결제에 사용하신 이메일 주소를 알려 주세요. 바로 확인하겠습니다.',true,32),
    ('비밀번호 재설정 링크 재발송','계정','재설정 링크는 발송 후 30분간 유효하고, 새로 요청하면 이전 링크는 만료됩니다. 로그인 화면에서 비밀번호 재설정을 다시 요청하신 뒤 가장 최근에 받은 메일의 링크를 눌러 주세요.',true,28),
    ('초대 메일이 오지 않을 때','계정','초대 메일이 스팸함이나 프로모션 탭으로 분류되는 경우가 있습니다. 확인 후에도 없으면 구성원 화면에서 초대 다시 보내기를 눌러 주세요. 회사 메일 관리자에게 noreply@supportflow.app을 허용 목록에 추가해 달라고 하시면 앞으로 바로 받을 수 있습니다.',true,21),
    ('오류 재현 정보 요청','기술 지원','확인을 위해 아래 정보를 알려 주시면 바로 재현해 보겠습니다.
- 문제가 생긴 시각
- 사용 중인 브라우저 또는 앱 버전
- 오류 화면 캡처나 오류 메시지
받는 대로 엔지니어링팀과 함께 확인하겠습니다.',true,18),
    ('장애 확인 및 진행 상황 공유','기술 지원','말씀하신 문제를 확인했고 엔지니어링팀이 원인을 분석하고 있습니다. 진행 상황은 이 문의로 계속 안내드리겠습니다. 급한 업무가 있으시면 임시로 사용할 수 있는 방법을 함께 찾아 드리겠습니다.',true,12),
    ('기능 요청 접수','제품','좋은 의견 감사합니다. 말씀하신 내용을 제품팀에 전달했습니다. 일정이 정해지면 업데이트 소식으로 안내드리겠습니다.',true,9),
    ('연말 휴무 안내','일반','12월 31일부터 1월 1일까지는 지원팀 휴무입니다. 접수된 문의는 1월 2일 오전부터 순서대로 답변드리겠습니다.',false,60)
  ) as x(title,category,content,active,days);

  select id into prompt from public.ai_prompt_versions
    where name='ticket-triage' and provider='mock' and is_active order by created_at desc limit 1;

  alter table public.tickets disable trigger tickets_set_updated_at;

  for item in select value from jsonb_array_elements(scenario) loop
    created := base - make_interval(mins => (item->>'age')::int);
    v_customer := case when item->>'c'='demo' then demo_customer
      else coalesce(customers[1 + ((item->>'c')::int % cardinality(customers))], demo_customer) end;
    v_assignee := case when item->'a' is null or jsonb_typeof(item->'a')='null' then null
      when item->>'a'='demo' then demo_agent
      when cardinality(agents)=0 then demo_agent
      else agents[1 + ((item->>'a')::int % cardinality(agents))] end;
    v_staff := coalesce(v_assignee, demo_admin);
    v_staff_role := case when v_assignee is null then 'admin'::public.user_role else 'agent'::public.user_role end;
    last_activity := created;
    last_customer_at := created;

    insert into public.tickets(title,content,status,priority,category,customer_id,assignee_id,created_at,updated_at,response_started_at)
    values(item->>'t', item->>'body', 'open', (item->>'p')::public.ticket_priority, item->>'cat', v_customer, v_assignee,
      created, created, created + make_interval(mins => coalesce((item->>'from')::int, 0)))
    returning id into v_ticket;
    ticket_count := ticket_count + 1;

    if v_assignee is not null then
      insert into public.ticket_logs(ticket_id,actor_id,action,before_value,after_value,created_at)
      values(v_ticket, demo_admin, 'assignee_changed', null, v_assignee::text, created + interval '4 minutes');
    end if;

    for msg in select value from jsonb_array_elements(coalesce(item->'m', '[]'::jsonb)) loop
      at_time := created + make_interval(mins => (msg->>'at')::int);
      insert into public.ticket_replies(ticket_id,author_id,content,is_internal,author_role,created_at)
      values(v_ticket,
        case when msg->>'k'='customer' then v_customer else v_staff end,
        msg->>'text', msg->>'k'='note',
        case when msg->>'k'='customer' then 'customer'::public.user_role else v_staff_role end,
        at_time)
      returning id into v_reply;
      insert into public.ticket_logs(ticket_id,actor_id,action,before_value,after_value,created_at)
      values(v_ticket,
        case when msg->>'k'='customer' then v_customer else v_staff end,
        case msg->>'k' when 'customer' then 'customer_message_added' when 'note' then 'internal_note_added' else 'reply_added' end,
        v_reply::text, null, at_time);
      if msg->>'k'='customer' then last_customer_at := at_time; end if;
      last_activity := greatest(last_activity, at_time);

      if msg ? 'fb' then
        at_time := created + make_interval(mins => (msg#>>'{fb,at}')::int);
        insert into public.ticket_feedback(ticket_id,reply_id,customer_id,responder_id,helpful,comment,created_at)
        values(v_ticket, v_reply, v_customer, v_staff, (msg#>>'{fb,helpful}')::boolean, coalesce(msg#>>'{fb,comment}',''), at_time);
        insert into public.ticket_logs(ticket_id,actor_id,action,before_value,after_value,created_at)
        values(v_ticket, v_customer, 'customer_feedback_submitted', null,
          case when (msg#>>'{fb,helpful}')::boolean then 'helpful' else 'unresolved' end, at_time);
        last_activity := greatest(last_activity, at_time);
      end if;
    end loop;

    ai := item->'ai';
    if ai is not null then
      -- Analysis runs right after the latest customer message it covers.
      at_time := last_customer_at + interval '1 minute';
      select coalesce(max(r.reply_order),0) into analyzed_order from public.ticket_replies r
        where r.ticket_id=v_ticket and not r.is_internal and r.created_at<=at_time;
      insert into public.ticket_ai_analyses(ticket_id,prompt_version_id,provider,model,category,sentiment,urgency,intent,
        suggested_priority,suggested_status,suggested_assignee_role,tags,summary,reason,reply_draft,confidence,needs_review,
        escalation_reason,raw_response,validation_status,created_by,created_at,source_reply_order)
      values(v_ticket, prompt, 'mock', 'mock-ticket-triage-v1', (item->>'cat')::public.ai_category,
        (ai->>'sent')::public.ai_sentiment, (ai->>'urg')::public.ai_urgency, (ai->>'intent')::public.ai_intent,
        (ai->>'prio')::public.ticket_priority, case when item->>'s'='open' then 'in_progress'::public.ticket_status else null end,
        case when ai->>'intent' in ('billing_issue','refund_request') then 'billing' when ai->>'intent'='bug_report' then 'technical' else null end,
        array(select jsonb_array_elements_text(ai->'tags')), ai->>'sum', ai->>'why', ai->>'draft', (ai->>'conf')::numeric,
        (ai->>'review')::boolean, ai->>'esc', jsonb_build_object('source','demo-scenario'), 'valid',
        v_customer, at_time, analyzed_order)
      returning id into v_analysis;
      insert into public.ticket_logs(ticket_id,actor_id,action,before_value,after_value,created_at)
      values(v_ticket, v_customer, 'ai_analysis_generated', null, v_analysis::text, at_time);

      if coalesce((ai->>'ok')::boolean, false) then
        at_time := at_time + interval '20 minutes';
        update public.ticket_ai_analyses set needs_review=false, review_decision='approved' where id=v_analysis;
        insert into public.ticket_ai_review_events(ticket_ai_analysis_id,ticket_id,reviewer_id,decision,note,created_at)
        values(v_analysis, v_ticket, v_staff, 'approved', null, at_time);
        insert into public.ticket_logs(ticket_id,actor_id,action,before_value,after_value,created_at)
        values(v_ticket, v_staff, 'ai_analysis_approved', v_analysis::text, v_analysis::text, at_time);
      end if;

      update public.tickets t set latest_ai_analysis_id=v_analysis,
        ai_needs_review=(ai->>'review')::boolean and not coalesce((ai->>'ok')::boolean,false),
        ai_sentiment=(ai->>'sent')::public.ai_sentiment, ai_urgency=(ai->>'urg')::public.ai_urgency,
        ai_confidence=(ai->>'conf')::numeric
      where t.id=v_ticket;
    end if;

    if item->>'s' in ('resolved','closed') then
      update public.tickets t set status=(item->>'s')::public.ticket_status where t.id=v_ticket;
      insert into public.ticket_logs(ticket_id,actor_id,action,before_value,after_value,created_at)
      values(v_ticket, v_staff, 'status_changed', 'open', item->>'s', last_activity + interval '1 minute');
      last_activity := last_activity + interval '1 minute';
    end if;

    update public.tickets t set updated_at=last_activity where t.id=v_ticket;

    -- Notifications are written by triggers at the reset time; give them the time of
    -- the event they announce so the bell reads "2시간 전" instead of "방금".
    update public.support_notifications n set created_at=coalesce(
      (select r.created_at from public.ticket_replies r where r.id=n.reply_id),
      created + interval '4 minutes')
    where n.ticket_id=v_ticket;

    -- Seeded tickets keep their age until a visitor works on them (see advance_demo_clock).
    insert into supportflow_private.demo_frozen_tickets(ticket_id) values(v_ticket);

    -- Seeded history is already "seen"; keep only the latest notification of flagged tickets unread.
    update public.support_notifications n set read_at=base where n.ticket_id=v_ticket;
    if coalesce((item->>'unread')::boolean, false) then
      update public.support_notifications n set read_at=null
      where n.id=(select max(x.id) from public.support_notifications x where x.ticket_id=v_ticket);
    end if;
  end loop;

  alter table public.tickets enable trigger tickets_set_updated_at;

  insert into supportflow_private.demo_clock(singleton, anchored_at) values(true, base)
  on conflict (singleton) do update set anchored_at=excluded.anchored_at;
  return format('reset: %s tickets', ticket_count);
end;
$fn$;
revoke all on function supportflow_private.rebuild_demo_scenario() from public,anon,authenticated;

create or replace function supportflow_private.advance_demo_clock()
returns text language plpgsql security definer set search_path='' as $fn$
declare
  anchor timestamptz;
  shift interval;
  -- Anything a visitor writes is newer than this; seeded rows are always at least
  -- 10 minutes older than the anchor. The margin also covers a visitor transaction
  -- that was still open during the previous run.
  touched_after timestamptz;
  moved integer := 0;
  released integer := 0;
begin
  perform pg_advisory_xact_lock(hashtextextended('supportflow.reset_demo_workspace', 0));
  select c.anchored_at into anchor from supportflow_private.demo_clock c where c.singleton;
  if anchor is null then
    return 'skipped: no demo clock';
  end if;
  shift := now() - anchor;
  if shift < interval '1 minute' then
    return 'skipped: clock is current';
  end if;
  touched_after := anchor - interval '5 minutes';

  -- Give up quickly rather than queue behind a long visitor transaction; the next run
  -- catches up with a larger shift.
  perform set_config('lock_timeout', '3s', true);
  -- Taken first: no write to tickets is in flight while we decide which ones moved.
  -- Deadlines are moved as they are (not recomputed from the business calendar), and no
  -- alert cycle or updated_at is touched.
  alter table public.tickets disable trigger user;

  delete from supportflow_private.demo_frozen_tickets f
  where exists(select 1 from public.tickets t where t.id=f.ticket_id and t.updated_at>touched_after)
     or exists(select 1 from public.ticket_replies x where x.ticket_id=f.ticket_id and x.created_at>touched_after)
     or exists(select 1 from public.ticket_logs x where x.ticket_id=f.ticket_id and x.created_at>touched_after)
     or exists(select 1 from public.ticket_ai_analyses x where x.ticket_id=f.ticket_id and x.created_at>touched_after)
     or exists(select 1 from public.ticket_ai_review_events x where x.ticket_id=f.ticket_id and x.created_at>touched_after)
     or exists(select 1 from public.ticket_feedback x where x.ticket_id=f.ticket_id and x.created_at>touched_after)
     or exists(select 1 from public.ticket_attachments x where x.ticket_id=f.ticket_id and x.created_at>touched_after);
  get diagnostics released = row_count;

  update public.tickets t set
    created_at=t.created_at+shift, updated_at=t.updated_at+shift,
    response_started_at=t.response_started_at+shift,
    response_due_at=t.response_due_at+shift, response_warning_at=t.response_warning_at+shift
  from supportflow_private.demo_frozen_tickets f where f.ticket_id=t.id;
  get diagnostics moved = row_count;
  alter table public.tickets enable trigger user;

  update public.ticket_replies x set created_at=x.created_at+shift from supportflow_private.demo_frozen_tickets f where f.ticket_id=x.ticket_id;
  update public.ticket_logs x set created_at=x.created_at+shift from supportflow_private.demo_frozen_tickets f where f.ticket_id=x.ticket_id;
  update public.ticket_ai_analyses x set created_at=x.created_at+shift from supportflow_private.demo_frozen_tickets f where f.ticket_id=x.ticket_id;
  update public.ticket_ai_review_events x set created_at=x.created_at+shift from supportflow_private.demo_frozen_tickets f where f.ticket_id=x.ticket_id;
  update public.ticket_feedback x set created_at=x.created_at+shift from supportflow_private.demo_frozen_tickets f where f.ticket_id=x.ticket_id;
  -- Notifications of a still-frozen ticket can be newer than the anchor (deadline alerts,
  -- a visitor marking one read); those keep their time until the next run.
  update public.support_notifications n set
    created_at=case when n.created_at<=anchor then n.created_at+shift else n.created_at end,
    read_at=case when n.read_at<=anchor then n.read_at+shift else n.read_at end,
    response_due_at=n.response_due_at+shift
  from supportflow_private.demo_frozen_tickets f where f.ticket_id=n.ticket_id;

  update supportflow_private.demo_clock c set anchored_at=now() where c.singleton;
  return format('advanced %s tickets by %s, released %s', moved, date_trunc('second', shift), released);
end;
$fn$;
revoke all on function supportflow_private.advance_demo_clock() from public,anon,authenticated;

do $schedule$
begin
 if exists(select 1 from pg_available_extensions where name='pg_cron') then
  create extension if not exists pg_cron;
  perform cron.schedule('supportflow-demo-clock','*/10 * * * *','select supportflow_private.advance_demo_clock();');
 end if;
end;
$schedule$;
commit;
