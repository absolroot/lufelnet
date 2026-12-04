---
name: lufelnet-supporters-update
description: Lufelnet About 후원자 목록을 Ko-fi와 동기화하고, 요청 시 미답글 후원을 찾아 감사 인사를 작성·게시합니다. About Thanks, 최근·정기 후원 반영, Ko-fi 답글을 요청할 때 사용합니다.
---

# Lufelnet 후원 목록 업데이트

목록 갱신과 답글을 함께 요청받으면 같은 Ko-fi 내역을 사용해 두 작업을 진행합니다. 목록만 요청받으면 목록을 갱신합니다.

## Ko-fi 내역 확인

1. `_private/supporters.csv`에서 마지막 Ko-fi 거래 날짜와 거래 ID를 확인합니다. 파일이 없으면 사용자에게 로컬 원본을 요청합니다. 공개 CSV에는 금액과 날짜가 없으므로 원본을 복원하는 데 사용할 수 없습니다.
2. **computer-use 스킬**로 [Ko-fi 프로필](https://ko-fi.com/absolroot)을 열고 로그인된 계정의 `Payments & orders`에서 `Received`를 선택합니다. 후원 유형을 따로 검토할 때는 `Tips`와 `Monthly subscriptions`를 사용하고, 각 목록에서 `Show more`를 끝까지 확인합니다.
3. `CSV`에서 필요한 월을 선택해 내보냅니다. 목록에 보이는 일회성 후원과 월 후원을 모두 포함하고, 마지막으로 반영한 월도 다시 확인합니다. 공개 피드에는 월 후원의 일부가 표시되지 않습니다. 내보내기에 포함된 이메일, 결제 수단, 메시지, 주소 등은 옮기지 않습니다.
4. `transaction_id`로 중복을 확인합니다. ID가 없는 기존 행은 표시명, 날짜, 금액, 통화를 대조해 같은 거래인지 확인합니다. 수기로 적은 날짜는 Ko-fi 기록과 다를 수 있으므로 후보가 여러 개면 따로 확인합니다. 표시명이 바뀐 경우 같은 후원자임을 확인한 뒤 한 이름으로 통일합니다.

## CSV 갱신과 확인

- `_private/supporters.csv`는 UTF-8로 저장합니다. `name,date,amount,currency,source,kind,transaction_id,public,highlight` 순서로 거래마다 한 행을 추가합니다. Ko-fi의 `DateTime (UTC)`는 `YYYY-MM-DD`, `Received`는 통화 기호 없는 숫자, `source`는 `ko-fi`, `kind`는 `one-time` 또는 `monthly`로 저장합니다. 이전에 월까지만 기록된 행은 `YYYY-MM`을 유지합니다.
- 기존 About, Ko-fi 공개 피드 또는 리더보드에서 공개 표시가 확인된 이름은 `public=yes`로 기록합니다. 익명 표시나 공개 여부가 확인되지 않은 이름은 `public=no`로 기록합니다. 기존 강조 표시가 있는 행을 수정할 때는 `highlight`를 유지합니다.
- 결제 CSV의 이름이 Ko-fi 공개 후원 화면의 표시명과 다르면 거래 ID로 같은 후원인지 대조한 뒤 공개 표시명을 사용합니다. 공개가 확인된 최초 후원과 비공개 자동 갱신 건은 각각의 공개 상태를 유지합니다.
- `python .agents/skills/lufelnet-supporters-update/scripts/generate_supporters.py`를 실행하고 같은 명령에 `--check`를 붙여 확인합니다. 공개 거래의 후원자별 합계 순으로 `_data/supporters.csv`를 만듭니다. 통화가 다른 거래는 표시 순서를 계산할 때만 USD 1달러당 1,400원으로 계산합니다. 공개 CSV의 열은 `name,highlight`입니다.
- `git check-ignore _private/supporters.csv`로 비공개 원본이 제외되는지 확인합니다. 전체 Jekyll 빌드 후 `/about/`, `/kr/about/`, `/en/about/`, `/jp/about/`, `/cn/about/`, `/es/about/`에서 후원 버튼을 열어 목록을 확인합니다. 빌드 결과에 `_private`가 포함되지 않았는지도 확인합니다.
- 사용자에게 확인한 기간과 추가·갱신 건수를 알려줍니다. 금액, 거래 ID, 비공개 이름은 공개 파일이나 완료 메시지에 옮기지 않습니다.


## Ko-fi 감사 답글

1. 로그인된 프로필의 후원 피드에서 `Show more`를 끝까지 열고 `Say thanks`가 남은 후원을 찾습니다. `Payments & orders`에서 일회성 후원과 최초 정기 후원(`First monthly`)을 대조합니다. 이미 공개 답글이 있거나 `You replied with a direct message`가 표시되면 제외합니다. 이미 최초 후원에 답한 사람의 자동 갱신마다 감사 인사를 반복하지 않습니다.
2. 피드에 메시지가 안 보이면 `View details`에서 비공개 메시지가 있는지 확인합니다. 같은 후원자의 일회성 후원이 여러 건이면 날짜와 거래 ID로 구분합니다.
3. **write-like-me 스킬**에 따라 Ko-fi의 기존 답글을 읽고 문체를 맞춥니다. 표본 수를 요청받았으면 그 수를 충족합니다. 기존 답글처럼 보통 한두 문장으로 쓰고, 후원자가 기능이나 경험을 언급했다면 그 내용을 짧게 받아줍니다. 메시지가 없으면 `Thank you so much for your support :)`, 기능을 언급했다면 `Thank you so much! I’m really glad you’re enjoying [feature] :)`처럼 씁니다.
4. 후원자, 답글 전문, 공개 범위를 한 번에 보여주고 게시 승인을 받습니다. 같은 이름이 여러 건이면 후원 날짜도 표시합니다. 공개 메시지에는 공개 답글을, 비공개 메시지나 메시지가 없는 후원에는 비공개 답글을 기본으로 제안합니다. 사용자가 승인한 문구와 공개 범위를 적용합니다.
5. 승인 후 각 거래에서 미답글 상태와 수신자를 확인합니다. 감사 인사를 입력한 다음 `Make this public` 또는 `Show publicly on my feed` 상태를 확인하고 전송합니다. 답글 본문 또는 비공개 답글 표시를 확인합니다. 전송 결과가 불확실하면 해당 거래를 다시 열어 게시 여부를 확인한 뒤 재시도합니다. 공개·비공개 게시 건수와 남은 건수를 보고합니다.
