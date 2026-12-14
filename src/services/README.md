# Services

Services contain business logic and tenant-scoped database operations. Every
company-owned query must be scoped by the authenticated membership's company ID.
Never trust a company ID supplied by the browser.
