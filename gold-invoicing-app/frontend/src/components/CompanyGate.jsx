import { useCompany } from '../CompanyContext';

/**
 * Renders children only when the active company matches.
 *
 * Props (use one):
 *   only="mdkj"   — render only for this company
 *   hide="rajsi"  — render for every company EXCEPT this one
 *
 * Examples:
 *   <CompanyGate only="mdkj"><th>Purity</th></CompanyGate>
 *   <CompanyGate hide="rajsi"><PurityInput /></CompanyGate>
 */
export default function CompanyGate({ only, hide, children }) {
    const { companyKey } = useCompany();
    if (only && companyKey !== only) return null;
    if (hide && companyKey === hide) return null;
    return children;
}
