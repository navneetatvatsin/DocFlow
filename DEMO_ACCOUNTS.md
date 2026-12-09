# DocFlow demo accounts

Live: https://cupdoc-dms-js-rbac.vercel.app

These are demo accounts with sample data. Password for every account: `demo123`

## Administrator

| Name | Email | Password |
|---|---|---|
| Navneet Prakash | admin@docflow.demo | demo123 |

## Heads of department (approve or reject)

Only the HOD of the department a document is sent to can approve or reject it.

| Department | Name | Email | Password |
|---|---|---|---|
| Design & Engineering | Ananya Iyer | hod.design@docflow.demo | demo123 |
| Planning | Rajesh Kumar | hod.planning@docflow.demo | demo123 |
| Procurement | Suresh Reddy | hod.procurement@docflow.demo | demo123 |
| Production | Arjun Singh | hod.production@docflow.demo | demo123 |
| Quality | Kavita Nair | hod.quality@docflow.demo | demo123 |
| Safety | Mohammed Irfan | hod.safety@docflow.demo | demo123 |
| Logistics | Deepak Chauhan | hod.logistics@docflow.demo | demo123 |

## Members (upload and send to any department HOD)

| Department | Name | Email | Password |
|---|---|---|---|
| Design & Engineering | Rohit Bansal | design.member@docflow.demo | demo123 |
| Design & Engineering | Sneha Kulkarni | design.member2@docflow.demo | demo123 |
| Planning | Neha Joshi | planning.member@docflow.demo | demo123 |
| Procurement | Pooja Menon | procurement.member@docflow.demo | demo123 |
| Production | Sanjay Patil | production.member@docflow.demo | demo123 |
| Production | Imran Shaikh | production.member2@docflow.demo | demo123 |
| Quality | Farhan Qureshi | quality.member@docflow.demo | demo123 |
| Safety | Lakshmi Pillai | safety.member@docflow.demo | demo123 |
| Logistics | Manoj Yadav | logistics.member@docflow.demo | demo123 |

## How approval works

1. A member uploads any file (PDF, Excel, Word, image, CAD, zip…) and picks the department to send it to.
2. That department's HOD gets a notification. Only that HOD can approve or reject.
3. The member gets a notification with the decision (and the reason, if rejected). A rejected file can be revised and sent again.
