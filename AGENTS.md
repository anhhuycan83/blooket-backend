# AGENTS.md — backend (con trỏ + luật riêng của repo)

Toàn bộ tài liệu trạng thái, handoff, runbook và luật chung nằm trong repo **private**
`blooket-docs` (workspace mount tại `docs/`). Trước khi làm việc, đọc:

1. `docs/project/AGENTS.md` — luật dự án đầy đủ (branching, CI/CD, subject ID, version)
2. `docs/project/HANDOFF.md` — trạng thái hiện tại và việc tiếp theo
3. `docs/project/NEXT_BUILD_NOTES.md` §6 — runbook hạ tầng Armbian

Nếu `docs/` không mở được: chạy `tools\link-workspace.ps1 -Workspace <thư mục workspace>`.

## Luật riêng của repo backend

* Sửa `data/` hoặc `src/` ⇒ **tăng `backendVersion`** trong `data/curriculum_tree.json`;
  sửa code API ⇒ tăng thêm `version` trong `package.json`.
* **Deploy chỉ xảy ra khi push `uat`** (rsync `data/` + `src/`, rebuild `blooket-api`).
  `main` chỉ để đồng bộ mốc release, không deploy.
* Không commit `.env`, `.env.*`, `*.log` (đã có trong `.gitignore`) và không đưa token vào repo.
* Giữ tương thích ngược với app cũ trên `main`: không đổi cấu trúc JSON/API mà app cũ đang đọc.
* Mỗi tuần mới cần thêm file `data/lessons/g<grade>_<subject>_w<week>.json` và khai báo tuần
  trong `curriculum_tree.json`.

## Kiểm thử

```powershell
node --test test/grade5-curriculum.test.js
```
