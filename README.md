# CupDoc — Enterprise Document Management System (Full-Stack JavaScript + RBAC + AI Assistant)

CupDoc is a 100% pure JavaScript (`.js` / `.jsx`) full-stack Document Management System built with **Next.js (App Router)**, **React**, **Tailwind CSS**, **Prisma ORM**, **PostgreSQL**, **Role-Based Access Control (Login/Logout)**, and an integrated **CupDoc AI Locator Assistant**.

## Features Included
- **Role-Based Login, Logout & Access Control (`ADMIN`, `EMPLOYEE`, `VIEWER`)**:
  - **Admin (`admin@cupdoc.in` / `admin123`)**: Full access to all folders, upload/delete/restore/purge Trash, assign/manage all compliance tasks, and inspect full repository paths.
  - **Employee (`employee@cupdoc.in` / `emp123`)**: Access to Finance, Strategy, Engineering, and SOP folders; upload files, fulfill assigned tasks, and soft-delete drafts.
  - **Other Employee / Viewer (`viewer@cupdoc.in` / `view123`)**: Read-only access to approved General SOPs & Engineering documentation; restricted from confidential Finance & Legal folders, uploads, and deletions.
- **CupDoc AI Document Locator Chatbot**: Permission-aware assistant that finds exact folder paths, document IDs, creation/upload dates, and pending tax/compliance tasks.
- **India Annual Tax & Statutory Compliance Checklist**: Pre-configured tasks for AIS/TIS, Form 26AS, ITR-V, Form 3CD Tax Audit, and GST Annual Return.
- **Policy-Enforced Folder Uploads & Dual-Date Filtration**: Filter simultaneously by File Format (`PDF`, `EXCEL`, `PPT`, `WORD`, `IMAGE`, `ARCHIVE`), Workflow Status, **Date of Creation**, **Uploadation Date**, Folder, and Full-Text Search/Tags.

## Department HOD Governance
- **10 department vaults**, defined once in `src/lib/departments.js`. Anyone with upload rights can submit to any vault.
- Every upload starts as **Pending review**. Only the HOD of that vault can approve or disapprove it. Staff, read-only users and other departments' HODs see the buttons disabled, and the server rejects them too.
- **Disapproval requires** a circumstance category and written feedback of at least 15 characters.
- The **uploader is notified** of every decision through the notification bell. Disapprovals also show an "Action required" banner until the uploader reviews the feedback.

| Department | HOD | Login |
|---|---|---|
| IT & Compliance | Navneet Prakash | admin@cupdoc.in / admin123 |
| Finance & Operations | Meera Krishnan | hod.finance@cupdoc.in / hod123 |
| Human Resources | Ananya Deshmukh | hod.hr@cupdoc.in / hod123 |
| Legal & Governance | Vikramaditya Rao | hod.legal@cupdoc.in / hod123 |
| Engineering & R&D | Siddharth Menon | hod.eng@cupdoc.in / hod123 |
| Procurement & Supply Chain | Rajesh Verma | hod.procurement@cupdoc.in / hod123 |
| Sales & Enterprise Growth | Priya Sharma | hod.sales@cupdoc.in / hod123 |
| Marketing & Brand Comms | Rohan Kulkarni | hod.marketing@cupdoc.in / hod123 |
| Quality Assurance & Audit | Neha Gupta | hod.qa@cupdoc.in / hod123 |
| Customer Success & Support | Amit Joshi | hod.cs@cupdoc.in / hod123 |

Staff: `employee@cupdoc.in / emp123` (Aarav Sharma, can upload) · Read-only: `viewer@cupdoc.in / view123`.
Use the profile menu in the top right to switch between demo profiles.

After pulling these changes run `npx prisma db push && npm run db:seed`.

## Local Setup
1. Extract this ZIP and open the folder:
   ```bash
   cd cupdoc-dms-js-rbac
   npm install
   ```
2. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
3. (Optional for PostgreSQL persistence) Push Prisma schema:
   ```bash
   npx prisma generate
   npx prisma db push
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` and sign in with any of the one-click demo role accounts or credentials listed on the login screen.
