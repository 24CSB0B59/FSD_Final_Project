# NATIONAL INSTITUTE OF TECHNOLOGY, WARANGAL
## Department of Computer Science and Engineering

# PROJECT REPORT

## CampusEvents: A Full-Stack Campus Event Discovery, High-Concurrency Seat Reservation, and Digital Ticketing Platform

*Submitted in partial fulfilment of the Final Evaluation of the course*  
**CS1303 - Full Stack Development**

| Field | Details |
| :--- | :--- |
| **Project title** | CampusEvents: A Full-Stack Campus Event Discovery, High-Concurrency Seat Reservation, and Digital Ticketing Platform |
| **Project type** | Individual |
| **Student name and roll number** | Rishabh Raturi - [Enter Roll No.] |
| **Course instructor / guide** | [Enter Course Instructor Name, Designation] |
| **Department** | Computer Science and Engineering |
| **Academic year / semester** | [2026-27 / Semester X] |
| **Date of submission** | 27/11/2026 |
| **GitHub repository** | https://github.com/rishabhraturi05/campusEvents |
| **Live deployment (if any)** | https://campus-events-one.vercel.app (Local: http://localhost:3000) |
| **Demo video** | [Enter Demo Video URL] |

---

## Certificate

This is to certify that the project report titled **"CampusEvents: A Full-Stack Campus Event Discovery, High-Concurrency Seat Reservation, and Digital Ticketing Platform"** is a bonafide record of the work carried out by **Rishabh Raturi ([Enter Roll No.])** in the Department of Computer Science and Engineering, National Institute of Technology, Warangal, during the academic year **[2026-27]**, as part of the final evaluation of the course **CS1303 - Full Stack Development**.

| Course Instructor | Head of Department |
| :--- | :--- |
| [Name and signature] | [Name and signature] |

Date: 27/11/2026 &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; Place: Warangal

---

## Acknowledgement

I express my sincere gratitude to my course instructor, [Instructor Name], in the Department of Computer Science and Engineering at the National Institute of Technology, Warangal, for their valuable guidance, architectural feedback, and continuous encouragement throughout the development of this project under CS1303. I also thank the department laboratory staff for maintaining the development infrastructure and providing timely technical support during debugging and testing. Finally, I am grateful to my peers and the open-source developer communities behind Next.js, Auth.js, and MongoDB, whose documentation enabled the implementation of robust concurrency and security practices in this system.

---

## Abstract

University campuses host numerous technical symposiums, cultural nights, and sports tournaments every semester, yet registrations are commonly handled through disconnected online forms that lack seat concurrency control, student identity verification, and centralized ticketing. This project is a full-stack campus event discovery, high-concurrency seat reservation, and digital ticketing platform called CampusEvents that allows students to browse upcoming events, reserve seats safely under live countdown locks, verify student eligibility, complete online payments, and receive downloadable QR-coded entry passes while enabling administrators to manage events and inspect attendee rosters. It was built using Next.js 16 (App Router) and React 19 with Tailwind CSS v4 on the frontend, Next.js Route Handlers and Proxy middleware on the backend, and MongoDB Atlas for persistent storage. Key features include a deterministic seat-reconciliation engine with 60-second Time-To-Live (TTL) reservation holds, hybrid authentication via NextAuth v5 (credentials with bcrypt hashing, Google OAuth, and token-based password reset), Role-Based Access Control (RBAC), Cloudinary student ID PDF verification, Razorpay HMAC-SHA256 payment verification, and HMAC-signed QR entry passes. The application was validated through a 19-case automated integration suite, ESLint static analysis, and Next.js production builds, achieving zero runtime errors and reliable multi-client seat consistency across local and cloud-backed environments.

**Keywords:** Next.js, React, MongoDB Atlas, Role-Based Access Control, Concurrency Control, Razorpay, Authentication, Digital Ticketing

---

## Table of Contents

1. Introduction
2. Requirements and Technology Stack
3. System Design
4. Implementation
5. Testing and Results
6. Team Contribution
7. Conclusion and Future Scope
8. References
9. Appendices

*(Note: Full print-formatted A4 PDF with embedded architecture diagrams, ER diagram, wireframes, Roman/Arabic pagination, and code listings is available at `docs/CampusEvents_Project_Report.pdf`, generated from `docs/PROJECT_REPORT.html`.)*

---

## 1. Introduction

### 1.1 Background and Motivation
In university environments, student clubs, academic departments, and cultural committees organize a wide spectrum of events throughout the academic year, ranging from technical hackathons and guest symposia to music festivals and inter-hostel sports tournaments. Effective event management requires seamless discovery for students, reliable seat inventory tracking for organizers, fraud-resistant eligibility verification, and rapid gate entry on the day of the event. Despite the technical capabilities available in modern web ecosystems, most campus events still rely on ad-hoc combinations of static Google Forms, manual spreadsheet reconciliation, screenshot-based UPI payment proofs, and fragmented social media announcements.

The motivation behind building **CampusEvents** stems from observing the recurring operational bottlenecks during peak university festival registrations. When limited-seat workshops or concerts open registration, concurrent requests frequently lead to overselling because static forms cannot enforce atomic capacity limits. Furthermore, manual verification of subsidized student tickets versus general admission tickets places an unnecessary administrative burden on organizers, while students lack a unified portal to track registration history or retrieve digital entry passes. CampusEvents addresses this real-world domain gap by delivering a unified, responsive, and concurrency-safe web platform tailored specifically for campus ecosystems.

### 1.2 Problem Statement
Current campus event registration workflows suffer from three major limitations: lack of concurrency-safe seat reservation, absence of automated student identity verification, and missing centralized administrative control. When multiple students attempt to register for a limited-capacity event simultaneously, non-atomic registration forms allow overselling and create inconsistent availability counts across browsers. Organizers also lack a secure, role-restricted system to create or remove events dynamically, inspect verified student ID documents, track real-time revenue, and notify registered attendees when an event is cancelled or deleted. There is a clear need for a full-stack web platform that combines real-time spot locking, secure payment verification, cryptographic digital passes, and Role-Based Access Control (RBAC).

### 1.3 Objectives
- To design and develop a responsive full-stack web application using Next.js 16 (App Router) and React 19 for discovering and booking campus events.
- To implement an atomic, race-free seat reservation engine featuring 60-second Time-To-Live (TTL) holds and deterministic spot reconciliation across concurrent browsers.
- To implement secure multi-provider authentication (Email/Password with `bcryptjs`, Google OAuth 2.0, and token-based password reset) alongside Role-Based Access Control (RBAC) separating students and administrators.
- To integrate Cloudinary cloud storage for server-validated Student ID PDF verification and Razorpay Checkout with HMAC-SHA256 signature verification for paid event tiers.
- To generate tamper-evident, HMAC-signed QR entry passes downloadable as PNG images directly from the booking flow and user dashboard.
- To provide an Admin Control Center enabling authorized administrators to create, edit, and delete events, audit platform metrics, and inspect registered attendee details.

### 1.4 Scope and Limitations
| In Scope | Out of Scope |
| :--- | :--- |
| Event discovery grid with live search and 4-second availability polling; support for numeric capacity & walk-in events; 60s reload-safe TTL seat holds; Auth.js (Credentials + Google OAuth + Forgot/Reset Password) & bfcache protection; Admin RBAC (`/admin` + inline cards); Cloudinary Student ID PDF verification; Razorpay HMAC checkout; PNG QR passes; Deleted-event alert on `/dashboard`. | Mobile camera QR scanner interface at venue entrance; automated outbound email/SMS dispatch via external SMTP server; Razorpay server webhooks; automated waitlist queueing when sold out; CSV/Excel roster export; Playwright browser CI pipeline. |

### 1.5 Existing Systems / Similar Websites
| Existing system | Key features | Gap addressed by this project |
| :--- | :--- | :--- |
| Google Forms + Spreadsheets | Quick form builder, automatic response logging in Sheets. | No real-time seat locks, manual payment screenshot checks, no automated QR pass generation. |
| Eventbrite / Unstop | Public event hosting, participant analytics, ticket exports. | Platform fees, lacks campus-specific Student ID PDF validation linked to subsidized tiers. |
| BookMyShow | High-concurrency timed seat locking, online gateways, QR tickets. | Built for commercial cinemas rather than campus RBAC, free walk-in fests, or admin PDF auditing. |

### 1.6 Target Users
- **Visitor:** Can browse events, search listings, monitor real-time seat availability, and trigger anonymous session-cookie holds prior to authentication.
- **Registered User / Student (`role: "user"`):** Can register/log in, reset forgotten passwords, upload Student ID PDFs, book free or paid events, view registrations on `/dashboard`, see alerts if an admin deleted a booked event, and download PNG QR passes.
- **Administrator (`role: "admin"`):** Configured via DB role and `ADMIN_EMAILS`; accesses `/admin` and inline card/detail controls to add, edit, or delete events, inspect revenue/booking KPIs, and audit attendee Student ID PDFs.

### 1.7 Report Organization
Chapter 2 covers requirements, stack choices, and tooling. Chapter 3 presents architecture, frontend hierarchy, database schema, API endpoints, wireframes, and security design. Chapter 4 details module implementation and engineering challenges solved. Chapter 5 reports testing methodology, 22 test cases, live API outputs, screenshots, and known issues. Chapters 6–9 provide individual contribution declaration, conclusion/future scope, IEEE references, and appendices.

---

## 2. Requirements and Technology Stack

### 2.1 Functional Requirements
- **FR1–FR3 (Auth & Recovery):** Registration/login with `bcryptjs` & Google OAuth (FR1), bfcache/auth-page backward-navigation protection (FR2), and cryptographic forgot/reset password flow (FR3).
- **FR4–FR7 (Discovery & Holds):** Live event search & 4s availability polling (FR4), 60s reload-safe TTL spot holds (FR5), multi-browser seat consistency & expiry cleanup (FR6), and walk-in event handling (FR7).
- **FR8–FR11 (Verification, Payments & Passes):** Server-validated Student ID PDF upload to Cloudinary (FR8), Razorpay order + HMAC-SHA256 verification (FR9), HMAC-signed PNG QR entry pass download (FR10), and `/dashboard` history with deleted-event notices (FR11).
- **FR12–FR14 (RBAC, Admin & UX):** Admin-only event CRUD guarded by 401/403 (FR12), `/admin` KPIs and searchable registrations roster (FR13), and flicker-free Light/Dark theme persistence (FR14).

### 2.2 Non-Functional Requirements
Concurrency & Consistency (`reconcileEventSpots`), Security (`bcryptjs` 12 rounds, JWT, HMAC-SHA256, `timingSafeEqual`), Input Validation (client + server), Responsiveness (Tailwind CSS v4 grids), Performance (SSR + hero image LCP `priority`), Maintainability (ESLint 9 clean).

### 2.3 Technology Stack
Next.js `16.2.6` (App Router, Turbopack), React `19.2.4`, Tailwind CSS `v4`, MongoDB Atlas (`mongodb` `6.21.0`), NextAuth `5.0.0-beta.31` + `@auth/mongodb-adapter` `3.11.2`, `bcryptjs` `3.0.3`, `razorpay` `2.9.6`, `cloudinary` `2.9.0`, `@vercel/analytics` `2.0.1`, ESLint `9`.

### 2.4 Development Environment and Tools
Windows OS, Node.js `v24.18.1`, VS Code / Antigravity IDE, Microsoft Edge / Chrome, MongoDB Atlas, Vercel.

---

## 3–9. Design, Implementation, Testing, Conclusion & Appendices
Full architectural diagrams (Figures 3.1–3.3), UI wireframes (Figures 3.4–3.6), complete database & API tables (Tables 3.1–3.3), implementation details (Chapter 4), 22 test cases & live verification results (Chapter 5), individual declaration (Chapter 6), conclusions & future scope (Chapter 7), 10 IEEE references (Chapter 8), and Appendices A–F are compiled in `docs/PROJECT_REPORT.html` and `docs/CampusEvents_Project_Report.pdf`.
