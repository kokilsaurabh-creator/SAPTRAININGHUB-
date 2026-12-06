# Admin Guide

Admins have every mentor right, plus they manage users, content, quizzes and the question bank.

| What the admin does | What mentors and trainees see |
|---|---|
| Adds users and resets passwords | Trainees and mentors can sign in |
| Pastes SharePoint links for each material | Trainees can open videos and documents |
| Sets quiz settings (questions drawn, time limit) | Quizzes become available |
| Imports the question bank from Excel | Each trainee gets a fresh, random paper |
| Grants second retakes | Trainee can attempt the quiz again |
| Approves mentors' own learning (unlock, review, finalise, mark done) | Mentors take quizzes under **My learning** |

## How to add a user

1. Open **Users** and click **Add user**.
2. Enter the user code (login id), name, role and mentor. For trainees, set the **Programme start** – the **Planned end** is proposed for you and can be changed.
3. Type a temporary password (at least 8 characters) and click **Add user**. Share the code and temporary password with the person; they must change it at first sign-in.

   ![Users](/guide/a-users.png)

> **Reset password** gives the user a new temporary password. **Deactivate** blocks sign-in at once; history is kept.

## How to add SharePoint links to material

1. Open **Content** and click **Edit** on a topic.
2. Under **Material**, click **Edit** on an item, or use **Add material** at the bottom.
3. In SharePoint, select the file, click **Share**, then **Copy link**. Paste the link into **SharePoint link** and save.
4. Click **Test link** to check it opens in a new tab.

   ![Topic material](/guide/a-content.png)

> In the topic settings you can also write the **Prove brief**, set target days and mark the topic **Required for programme completion**.

## How to set up a quiz

1. Open **Quizzes**. Each quiz shows its question pool against how many questions it draws, and an availability badge.
2. Click **Edit** to change the number of Basic and Advanced questions drawn, the time limit or the pass mark (hidden from trainees).

   ![Quizzes](/guide/a-quizzes.png)

> A quiz shows **Not available** to trainees until its pool has at least as many active questions as it draws. Aim for three times the draw so papers do not repeat.

## How to import questions

1. Update **SCM_Question_Bank.xlsx** (sheet **Questions**). Set **Status** to **Active** for questions that are ready, **Draft** for work in progress, **Retired** to withdraw.
2. Open **Import questions**, choose the file and click **Check**.
3. Read the report: errors (with row numbers) must be fixed in Excel; warnings are advice.
4. When there are no errors, click **Import**. Active questions missing from the file are retired automatically.

   ![Import questions](/guide/a-import.png)

> The Excel file is the master copy of all questions. Edit questions in Excel and re-import – never in the hub.

## How to grant a second retake

1. Open the trainee from **Trainees**.
2. Under **Quiz access**, click **Grant retake**. Mentors can grant one retake; only admins can grant more.

## How to approve a mentor's learning

1. On the **Overview**, scroll to the **Mentors** section. It lists mentor quiz requests, mentor attempts to finalise and each mentor's current topic.
2. Click **Unlock** for a request, or **Review** for a submitted attempt, and finalise it as you would for a trainee. Retakes follow the same rule: one retake, then a second needs another admin action.
3. Click a mentor's name to move them to Prove or mark a topic done.
4. Mentors can never approve their own attempts or another mentor's.
