# 🎟️ CampusEvents

**CampusEvents** is a modern full-stack event booking and management platform that enables users to discover events, reserve seats, make secure online payments, and receive QR-based digital passes.

---

## 🚀 Features

### Event Management

* Browse upcoming events with detailed information.
* View event categories, dates, and locations.
* Dynamic event pages powered by Next.js App Router.

### Real-Time Availability

* Live spot availability updates every 4 seconds.
* No page refresh required.
* Ensures users always see the latest seat count.

### Authentication & Security

* Email and Password authentication using **NextAuth v5**.
* Passwords securely hashed with **bcryptjs**.
* Google OAuth 2.0 Sign-In support.
* Session-based authentication with secure cookies.

### Seat Reservation System

* Pessimistic locking mechanism prevents double booking.
* Seats are temporarily held for 60 seconds before payment.
* Automatic release of expired reservations.

### Secure Payments

* Integrated with **Razorpay**.
* Server-side order creation and payment verification.

### Digital Event Passes

* QR-enabled event tickets.
* Downloadable PNG passes generated on the client side.

### User Dashboard

* View booking history.
* Re-download event passes.

---

## 🛠️ Tech Stack

| Layer              | Technology                |
| ------------------ | ------------------------- |
| **Framework**      | Next.js 16 (App Router)   |
| **Frontend**       | React 19, Tailwind CSS v4 |
| **Database**       | MongoDB Atlas             |
| **Authentication** | NextAuth v5               |
| **Payments**       | Razorpay                  |
| **Cloud Storage**  | Cloudinary                |
| **Security**       | bcryptjs,                 |

---

## ⚙️ Environment Variables

Create a `.env.local` file in the project root.

```env
# MongoDB
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net
MONGODB_DB=campusEvents

# NextAuth
AUTH_SECRET=your_32_character_next_auth_secret_key
AUTH_URL=http://localhost:3000

# Google OAuth
GOOGLE_CLIENT_ID=your_google_oauth_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

# Razorpay
RAZORPAY_KEY_ID=rzp_test_your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret

# Configuration
TICKET_PRICE_STUDENT=1
TICKET_PRICE_NON_STUDENT=2
RESERVATION_TTL_MS=60000

# Pass Signing
PASS_SECRET=your_pass_signature_secret_key
```

---

## 💻 Local Setup

### 1. Clone the Repository

```bash
git clone <repository_url>
cd campusEvents
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file and add all required credentials.

### 4. Seed Event Data (Optional)

Example event document:

```json
{
  "title": "Annual Tech Symposium 2026",
  "category": "Academic",
  "date": "2026-10-15T09:00:00.000Z",
  "location": "Main Auditorium",
  "spots": 100,
  "description": "An all-day event featuring engineering talks and project showcases.",
  "image": "https://images.unsplash.com/photo-1540575467063-178a50c2df87"
}
```

### 5. Run the Development Server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

---

## 📁 Project Structure

```text
campusEvents/
├── app/
│   ├── api/
│   │   ├── auth/[...nextauth]
│   │   ├── auth/register
│   │   ├── bookings
│   │   ├── events/availability
│   │   ├── payments/create-order
│   │   ├── payments/verify
│   │   └── reservations
│   ├── dashboard/
│   ├── events/[id]/
│   ├── login/
│   ├── signup/
│   ├── globals.css
│   └── layout.js
├── components/
│   ├── auth/
│   ├── dashboard/
│   ├── events/
│   ├── home/
│   ├── layout/
│   ├── providers/
│   └── ui/
├── lib/
│   ├── cloudinary.js
│   ├── create-booking.js
│   ├── event-registration.js
│   ├── events.js
│   ├── mongodb.js
│   ├── passes.js
│   ├── razorpay.js
│   ├── reservation-session.js
│   ├── reservations.js
│   └── ticket-pricing.js
├── public/
│   └── theme-init.js
├── docs/
│   └── TECH_STACK.md
├── next.config.mjs
└── package.json
```


This project is intended for educational and learning purposes.
Feel free to fork, modify, and extend it for your own use.

# 🎟️ CampusEvents

**CampusEvents** is a modern full-stack event booking and management platform that enables users to discover events, reserve seats, make secure online payments, and receive QR-based digital passes.

---

## 🚀 Features

### Event Management

* Browse upcoming events with detailed information.
* View event categories, dates, and locations.
* Dynamic event pages powered by Next.js App Router.

### Real-Time Availability

* Live spot availability updates every 4 seconds.
* No page refresh required.
* Ensures users always see the latest seat count.

### Authentication & Security

* Email and Password authentication using **NextAuth v5**.
* Passwords securely hashed with **bcryptjs**.
* Google OAuth 2.0 Sign-In support.
* Session-based authentication with secure cookies.

### Seat Reservation System

* Pessimistic locking mechanism prevents double booking.
* Seats are temporarily held for 60 seconds before payment.
* Automatic release of expired reservations.

### Secure Payments

* Integrated with **Razorpay**.
* Server-side order creation and payment verification.

### Digital Event Passes

* QR-enabled event tickets.
* Downloadable PNG passes generated on the client side.

### User Dashboard

* View booking history.
* Re-download event passes.
* Manage event registrations from one place.

---

## 🛠️ Tech Stack

| Layer              | Technology                |
| ------------------ | ------------------------- |
| **Framework**      | Next.js 16 (App Router)   |
| **Frontend**       | React 19, Tailwind CSS v4 |
| **Database**       | MongoDB Atlas             |
| **Authentication** | NextAuth v5               |
| **Payments**       | Razorpay                  |
| **Cloud Storage**  | Cloudinary                |
| **Security**       | bcryptjs,                 |

---

## ⚙️ Environment Variables

Create a `.env.local` file in the project root.

```env
# MongoDB
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net
MONGODB_DB=campusEvents

# NextAuth
AUTH_SECRET=your_32_character_next_auth_secret_key
AUTH_URL=http://localhost:3000

# Google OAuth
GOOGLE_CLIENT_ID=your_google_oauth_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

# Razorpay
RAZORPAY_KEY_ID=rzp_test_your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret

# Configuration
TICKET_PRICE_STUDENT=1
TICKET_PRICE_NON_STUDENT=2
RESERVATION_TTL_MS=60000

# Pass Signing
PASS_SECRET=your_pass_signature_secret_key
```

---

## 💻 Local Setup

### 1. Clone the Repository

```bash
git clone <repository_url>
cd campusEvents
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file and add all required credentials.

### 4. Seed Event Data (Optional)

Example event document:

```json
{
  "title": "Annual Tech Symposium 2026",
  "category": "Academic",
  "date": "2026-10-15T09:00:00.000Z",
  "location": "Main Auditorium",
  "spots": 100,
  "description": "An all-day event featuring engineering talks and project showcases.",
  "image": "https://images.unsplash.com/photo-1540575467063-178a50c2df87"
}
```

### 5. Run the Development Server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

---

## 📁 Project Structure

```text
campusEvents/
├── app/
│   ├── api/
│   │   ├── auth/[...nextauth]
│   │   ├── auth/register
│   │   ├── bookings
│   │   ├── events/availability
│   │   ├── payments/create-order
│   │   ├── payments/verify
│   │   └── reservations
│   ├── dashboard/
│   ├── events/[id]/
│   ├── login/
│   ├── signup/
│   ├── globals.css
│   └── layout.js
├── components/
│   ├── auth/
│   ├── dashboard/
│   ├── events/
│   ├── home/
│   ├── layout/
│   ├── providers/
│   └── ui/
├── lib/
│   ├── cloudinary.js
│   ├── create-booking.js
│   ├── event-registration.js
│   ├── events.js
│   ├── mongodb.js
│   ├── passes.js
│   ├── razorpay.js
│   ├── reservation-session.js
│   ├── reservations.js
│   └── ticket-pricing.js
├── public/
│   └── theme-init.js
├── docs/
│   └── TECH_STACK.md
├── next.config.mjs
└── package.json
```

