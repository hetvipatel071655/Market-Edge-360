import { CampaignRecord } from '../types';

export function formatInr(amount: number): string {
  const absFormatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Math.abs(amount));
  return amount < 0 ? `-₹${absFormatted}` : `₹${absFormatted}`;
}

export function formatCompactVariance(variance: number): string {
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Math.abs(variance));
  if (variance > 0) return `+₹${formatted} variance`;
  if (variance < 0) return `-₹${formatted} variance`;
  return `₹0 variance`;
}

export function getCampaignSpend(campaign: CampaignRecord): {
  actualSpend: number;
  adSpend: number;
  variance: number;
} {
  const actualSpend = campaign.expenses.reduce((sum, e) => sum + e.amount, 0);
  const adSpend = campaign.expenses
    .filter((e) => e.isAdSpend)
    .reduce((sum, e) => sum + e.amount, 0);
  return {
    actualSpend,
    adSpend,
    variance: actualSpend - campaign.plannedBudget,
  };
}

export function computeCampaignRoas(campaign: CampaignRecord): string {
  const { adSpend } = getCampaignSpend(campaign);
  const rev = campaign.adAttributedRevenue ?? 0;
  if (adSpend <= 0 || campaign.attributedRevenue == null || campaign.attributionStatus === 'Unverified') {
    return 'Not calculable';
  }
  const roas = rev / adSpend;
  return `${roas.toFixed(1)}x`;
}

export function computeCampaignRoi(campaign: CampaignRecord): string {
  const { actualSpend } = getCampaignSpend(campaign);
  if (actualSpend <= 0 || campaign.attributedRevenue == null) {
    return 'Not calculable';
  }
  const roi = ((campaign.attributedRevenue - actualSpend) / actualSpend) * 100;
  return `${roi >= 0 ? '+' : ''}${roi.toFixed(1)}%`;
}

export function computeWorkspaceFinancials(
  campaigns: CampaignRecord[],
  costBasis: 'total_marketing_cost' | 'ad_spend_only'
) {
  let totalPlanned = 0;
  let totalActual = 0;
  let totalAdSpend = 0;
  let totalAttributedRev = 0;
  let totalAdAttributedRev = 0;

  for (const c of campaigns) {
    const { actualSpend, adSpend } = getCampaignSpend(c);
    totalPlanned += c.plannedBudget;
    totalActual += actualSpend;
    totalAdSpend += adSpend;
    if (c.attributedRevenue != null) {
      totalAttributedRev += c.attributedRevenue;
    }
    if (c.adAttributedRevenue != null) {
      totalAdAttributedRev += c.adAttributedRevenue;
    }
  }

  const variance = totalActual - totalPlanned;
  const selectedCost = costBasis === 'total_marketing_cost' ? totalActual : totalAdSpend;
  const selectedRev = costBasis === 'total_marketing_cost' ? totalAttributedRev : totalAdAttributedRev;

  const roiLabel =
    selectedCost > 0
      ? `${(((selectedRev - selectedCost) / selectedCost) * 100) >= 0 ? '+' : ''}${(((selectedRev - selectedCost) / selectedCost) * 100).toFixed(1)}%`
      : 'Not calculable';

  const roasLabel = totalAdSpend > 0 ? `${(totalAdAttributedRev / totalAdSpend).toFixed(1)}x` : 'Not calculable';

  return {
    totalPlanned,
    totalActual,
    totalAdSpend,
    totalAttributedRev,
    totalAdAttributedRev,
    variance,
    selectedCost,
    selectedRev,
    roiLabel,
    roasLabel,
  };
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/csv;charset=utf-8;'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
