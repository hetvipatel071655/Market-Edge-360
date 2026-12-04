import { CampaignRecord } from '../../src/types.ts';

export interface CampaignFinancialSummary {
  actualSpend: number;
  adSpend: number;
  variance: number;
  roiPct: number | null;
  roasMultiple: number | null;
}

export function calculateCampaignFinancials(
  campaign: Pick<CampaignRecord, 'plannedBudget' | 'attributedRevenue' | 'adAttributedRevenue' | 'attributionStatus' | 'expenses'>,
  costBasis: 'total_marketing_cost' | 'ad_spend_only' = 'total_marketing_cost'
): CampaignFinancialSummary {
  const actualSpend = campaign.expenses.reduce((sum, exp) => sum + exp.amount, 0);
  const adSpend = campaign.expenses.filter((exp) => exp.isAdSpend).reduce((sum, exp) => sum + exp.amount, 0);
  const variance = actualSpend - campaign.plannedBudget;

  const selectedCost = costBasis === 'ad_spend_only' ? adSpend : actualSpend;
  const selectedRevenue =
    costBasis === 'ad_spend_only' ? campaign.adAttributedRevenue : campaign.attributedRevenue;

  const roiPct =
    selectedCost > 0 && selectedRevenue != null
      ? Number((((selectedRevenue - selectedCost) / selectedCost) * 100).toFixed(2))
      : null;

  const roasMultiple =
    adSpend > 0 &&
    campaign.attributedRevenue != null &&
    campaign.attributionStatus !== 'Unverified' &&
    campaign.adAttributedRevenue != null
      ? Number((campaign.adAttributedRevenue / adSpend).toFixed(2))
      : null;

  return {
    actualSpend,
    adSpend,
    variance,
    roiPct,
    roasMultiple,
  };
}
