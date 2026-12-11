# CasaFarma - Business Description

## Executive Summary

CasaFarma is a Next.js 16+-based digital platform that creates a regulated pharmaceutical marketplace connecting Angolan consumers (utentes/clients) with pharmacies and distributors formally licensed by the Ministry of Health (MINSA/ARMED) of the Republic of Angola. The platform ensures all products listed originate from pharmacies with valid commercial licenses, sanitary authorization, and registered pharmacists from the Ordem dos Farmacêuticos de Angola (OFA).

The platform addresses the critical need for secure, compliant access to authentic medications in Angola while maintaining full regulatory traceability and safety standards.

## Problem Statement

### Market Gaps in Angolan Pharmaceutical Distribution

1. **Lack of Digital Integration**: No centralized platform for consumers to find licensed pharmacies and verify medication authenticity
2. **Regulatory Compliance Complexity**: Pharmacies must navigate multiple approval layers (Alvará Comercial, Licença MINSA, OFA registration)
3. **Trust Deficit**: Consumers cannot easily distinguish between licensed and unlicensed pharmacies
4. **Fragmented Ordering**: No standard digital ordering system for prescription and over-the-counter medications
5. **Auditing Inefficiency**: Manual, paper-based verification processes for pharmacy licensing and prescription validation

### User Pain Points

- **Customers**: Difficulty finding reliable pharmacies, verifying medication authenticity, managing prescriptions
- **Pharmacy Owners**: Complex credentialing process, lack of visibility, manual order management
- **Admins/Auditors**: Cumbersome document verification, no centralized oversight platform

## Solution Overview

CasaFarma provides a complete digital ecosystem with role-based access for three primary user types:

### 1. Customers / Utentes (Consumers)
- Browse verified pharmacy marketplace
- Search medications by name, active ingredient, category
- Filter by municipality, price range, presentation form
- Submit digital prescriptions
- Track order status in real-time
- Home delivery or store pickup options

### 2. Pharmacy Owners / Distributors
- Register with required documentation (Alvará Comercial, Licença MINSA, OFA registration)
- Onboard products with full specification (active ingredients, dosage, presentation, pricing)
- Manage inventory and orders
- Receive approval status (PENDING → APPROVED → ACTIVE)
- Access compliance alerts and regulatory updates

### 3. Administrators / Auditors
- Review and approve/reject pharmacy credentials
- Validate prescriptions for controlled substances
- Monitor marketplace compliance
- Generate regulatory reports
- Manage user roles and permissions## Architecture & Technical Stack

### Frontend

- Next.js 16+ with App Router
- React 19.3.0 with TypeScript
- Tailwind CSS 4 with Turbopack development
- Client-side marketplace with real-time filtering
- Responsive design for mobile and desktop

### Backend & Data

- Prisma ORM with PostgreSQL persistence and versioned migrations
- Embedded PostgreSQL for local development (`.pgdata`)
- Session management with HMAC-signed tokens
- Proxy-based RBAC security layer (proxy.ts)

### Security

- PBKDF2-SHA512 password hashing
- Timing-safe comparison for credentials
- HMAC signature verification for sessions
- Route protection at middleware/proxy level
- Cookie-based sessions with httpOnly flag

### Key Files Structure

/pp/                    # Next.js app router
  /auth/               # Authentication pages (login, register, register-pharmacy)
  /dashboard/          # Role-dashboards (admin, customer, pharmacy)
  /actions/            # Server actions (auth.ts, pharmacy.ts)
  /actions/auth.ts     # Session management and authentication
  /actions/pharmacy.ts # Pharmacy onboarding and management

/\lib/                   # Business logic and data layers
  /db.ts               # DbUser, DbPharmacyProfile, DbProduct, DbOrder interfaces
  /auth/               # Crypto (hashPassword, verifyPassword, signSessionToken, verifySessionToken)
  /auth/constants.ts   # ROLES, VERIFICATION_STATUS, COOKIE_SESSION_NAME, ANGOLA_PROVINCES
  /auth/session.ts     # Session creation, retrieval, destruction

/\components/           # React components
  /marketplace/        # MarketplaceClient, ProductCard, MarketplaceNavbar

/\proxy.ts              # RBAC middleware for all dashboard/auth routes

/\README.md               # Project documentation
## Business Model

### Value Proposition

| Stakeholder | Value |
|-------------|-------|
| Customers | Access to verified medications, prescription management, doorstep delivery, price transparency |
| Pharmacies | Digital storefront, streamlined order management, regulatory compliance support, broader market reach |
| Auditors/MINSA | Centralized oversight, automated compliance tracking, reduced paperwork, real-time violation alerts |

### Revenue Streams (Planned)

1. Pharmacy Onboarding Fee: One-time credential verification and registration fee
2. Transaction Fee: Percentage per completed order processed through platform
3. Premium Listings: Enhanced visibility for pharmacies (featured placement in search results)
4. Subscription Plans: Tiered monthly plans for advanced analytics, inventory management integrations
5. Data Insights: Aggregated, anonymized marketplace data sales to pharmaceutical partners and regulators

### Cost Structure

- Development & maintenance (core team)
- Infrastructure (Next.js hosting, database, storage)
- Compliance & regulatory updates
- Security audits and token management
- Customer support operations
## Market Analysis

### Target Market

- Primary: Angola population (~35M), with growing internet penetration
- Secondary: Portuguese-speaking African countries (PALOP) with similar regulatory frameworks
- TAM: Angolan pharmaceutical market estimated at $X billions annually
- SAM: Verified online pharmaceutical sales channel in Angola

### Competitive Landscape

- Direct: No exact digital equivalent currently operating in Angola
- Indirect: Physical pharmacy chains, WhatsApp-based ordering, unverified online pharmacies
- Regulatory: MINSA-authorized platforms, pharmaceutical distributor networks

### Growth Opportunities

1. Provincial Expansion: Onboard pharmacies across all 18 provinces
2. Product Expansion: Add healthcare products beyond medications (supplements, diagnostics)
3. B2B Integration: Connect with pharmaceutical manufacturers and distributors
4. Mobile App: Native iOS/Android application
5. Telemedicine Integration: Virtual prescription consultations
6. Insurance Integration: Connect with national health insurance schemes
## Roadmap

### Phase 1: Launch (Current)
- Core marketplace with search and filtering
- Pharmacy onboarding with document verification
- Customer registration and order placement
- Admin dashboard for approvals
- RBAC-protected routes and sessions

### Phase 2: Scale (Q2 2026)
- Provincial pharmacy onboarding campaign
- Prescription validation workflow integration
- Payment integration (mobile money, bank transfer)
- Multi-language support (Português, Inglês)

### Phase 3: Ecosystem (Q4 2026)
- Telemedicine consultant integration
- Insurance reimbursement module
- Export market expansion (PALOP countries)
- API for third-party pharmacy management systems

### Phase 4: Market Leadership (2027)
- National compliance certification
- Partnership with MINSA for national pharmaceutical database
- Advanced analytics and forecasting
- Franchise model for neighboring countries
## Unique Differentiators

1. Regulatory-First Design: Built specifically around MINSA and OFA requirements from the ground up
2. Angola-Centric: Complete province and municipality coverage with local currency (Kwanzas)
3. Role-Specific Experiences: Each user type gets optimized, not just scaled-down, interfaces
4. Compliance Transparency: Real-time verification status visible to all marketplace participants
5. Hybrid Architecture: Combines modern Next.js 16 features with robust, tested security patterns
6. Offline-Ready: In-memory data store enables development and testing without immediate database setup
## Compliance & Regulatory Alignment

### Angolan Health Regulations

- MINSA/ARMED: Ministerio da Saúde - Administração dos Recursos Medicinais e Dentários
- OFA: Ordem dos Farmacêuticos de Angola - Professional regulatory body
- Alvará Comercial: Commercial operating license requirement
- Licença Sanitária: Sanitary operating license for pharmacies

### Data Protection

- Patient prescription data confidentiality
- Secure handling of personal information (NIF, contact details)
- Compliance with Angolan data protection regulations
- Audit trails for all approval/rejection actions

### Security Certifications (Planned)

- OWASP Top 10 compliance
- Regular security penetration testing
- Token rotation and expiration policies
- Secure password storage standards
## Conclusion

CasaFarma represents a transformative approach to pharmaceutical distribution in Angola, digitizing and securing the marketplace while maintaining strict regulatory compliance. By bridging the gap between licensed pharmacies and health-conscious consumers, the platform addresses critical market needs while establishing a foundation for national digital health infrastructure.

The combination of regulatory-aware design, role-optimized experiences, and Angola-specific features positions CasaFarma as the leading platform for legitimate pharmaceutical commerce in the region, with clear paths to expansion across Portuguese-speaking Africa.

Mission: To ensure every Angolan has access to verified, authentic medications through a trusted digital platform in full compliance with national health regulations.

Vision: To become the definitive digital marketplace for pharmaceuticals in Angola and the PALOP community, recognized by MINSA and OFA as the primary channel for regulated medicine distribution.