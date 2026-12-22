import { describe, expect, it } from 'vitest';
import { POLICIES, RETAILER_IDS } from './policies';
import { calcPriceBeat, roundMoney } from './pricebeat';

describe('published policies', () => {
  it('uses a source page for every retailer and never invents a beat percentage', () => {
    for (const id of RETAILER_IDS) {
      const policy = POLICIES[id];
      expect(policy.sourceUrl).toMatch(/^https:\/\//);
      expect(policy.checkedOn).toBe('2026-12-22');
      // Only Anaconda publishes a fixed percentage (10%). Every other retailer is null.
      expect(policy.publishedBeatPercent).toBe(id === 'anaconda' ? 10 : null);
      expect(policy.claim.length).toBeGreaterThan(0);
      expect(policy.conditions.length).toBeGreaterThan(0);
      expect(policy.exclusions.length).toBeGreaterThan(0);
    }
  });

  it('records match vs beat honestly for each retailer', () => {
    expect(POLICIES.jb.beatType).toBe('match');
    expect(POLICIES.hn.beatType).toBe('match');
    expect(POLICIES.bing.beatType).toBe('match');
    expect(POLICIES.tgg.beatType).toBe('beat');
    expect(POLICIES.hn.claimWindowDays).toBe(7);
    expect(POLICIES.hn.addsCompetitorDelivery).toBe(false);
    expect(POLICIES.jb.addsCompetitorDelivery).toBe(true);
    expect(POLICIES.bing.addsCompetitorDelivery).toBe(true);
    expect(POLICIES.bing.excludedBrands).toContain('apple');
    expect(POLICIES.bcf.beatType).toBe('match');
    expect(POLICIES.bcf.addsCompetitorDelivery).toBe(true);
    expect(POLICIES.rebel.beatType).toBe('match');
    expect(POLICIES.rebel.addsCompetitorDelivery).toBe(true);
    expect(POLICIES.anaconda.beatType).toBe('beat');
    expect(POLICIES.anaconda.publishedBeatPercent).toBe(10);
    expect(POLICIES.anaconda.addsCompetitorDelivery).toBe(true);
    expect(POLICIES.anaconda.claimWindowDays).toBe(0);
  });
});

describe('calcPriceBeat - JB Hi-Fi', () => {
  it('matches a cheaper competitor price and adds competitor delivery', () => {
    const result = calcPriceBeat({
      target: 'jb',
      targetPrice: 318,
      competitorPrice: 299,
      competitorDelivery: 10,
      competitorName: 'The Good Guys',
    });
    expect(result.eligible).toBe(true);
    expect(result.outcome).toBe('match');
    expect(result.priceYouPay).toBe(309);
    expect(result.competitorEffective).toBe(309);
    expect(result.savings).toBe(9);
    expect(result.beatExtra).toBe(0);
    expect(result.beatPercent).toBeNull();
    expect(result.headline).toContain('should match The Good Guys');
    expect(result.headline).toContain('$309.00');
    expect(result.notes.join(' ')).toContain('delivery');
  });

  it('does not claim a match when delivery makes the competitor dearer', () => {
    const result = calcPriceBeat({ target: 'jb', targetPrice: 318, competitorPrice: 310, competitorDelivery: 15 });
    expect(result.eligible).toBe(false);
    expect(result.outcome).toBe('already-cheaper');
    expect(result.priceYouPay).toBe(318);
    expect(result.savings).toBe(0);
  });

  it('treats an equal price as already matched', () => {
    const result = calcPriceBeat({ target: 'jb', targetPrice: 250, competitorPrice: 250 });
    expect(result.outcome).toBe('already-cheaper');
    expect(result.headline).toContain('same price');
    expect(result.savings).toBe(0);
  });
});

describe('calcPriceBeat - Harvey Norman', () => {
  it('matches without adding delivery and mentions the 7 day window', () => {
    const result = calcPriceBeat({
      target: 'hn',
      targetPrice: 999,
      competitorPrice: 899,
      competitorDelivery: 60,
      competitorName: 'JB Hi-Fi',
    });
    expect(result.eligible).toBe(true);
    expect(result.outcome).toBe('match');
    expect(result.priceYouPay).toBe(899);
    expect(result.competitorEffective).toBe(899);
    expect(result.savings).toBe(100);
    expect(result.notes.join(' ')).toContain('7 days');
    expect(result.notes.join(' ')).toContain('excludes pricing with included delivery');
  });
});

describe('calcPriceBeat - The Good Guys', () => {
  it('shows the lower price as the Price Beat estimate with no made-up percentage', () => {
    const result = calcPriceBeat({
      target: 'tgg',
      targetPrice: 1000,
      competitorPrice: 950,
      competitorName: 'JB Hi-Fi',
    });
    expect(result.eligible).toBe(true);
    expect(result.policy.beatType).toBe('beat');
    expect(result.beatPercent).toBeNull();
    expect(result.priceYouPay).toBe(950);
    expect(result.savings).toBe(50);
    expect(result.beatExtra).toBe(0);
    expect(result.headline).toContain('Price Beat');
    expect(result.notes.join(' ')).toContain('no fixed Price Beat percentage');
    expect(result.steps.join(' ')).toContain('1300 942 765');
  });

  it('adds online competitor delivery to the estimate', () => {
    const result = calcPriceBeat({
      target: 'tgg',
      targetPrice: 1000,
      competitorPrice: 940,
      competitorDelivery: 20,
    });
    expect(result.competitorEffective).toBe(960);
    expect(result.priceYouPay).toBe(960);
    expect(result.savings).toBe(40);
  });
});

describe('calcPriceBeat - Bing Lee', () => {
  it('matches including GST and delivery', () => {
    const result = calcPriceBeat({
      target: 'bing',
      targetPrice: 500,
      competitorPrice: 480,
      competitorDelivery: 15,
      brand: 'Sony',
      competitorName: 'JB Hi-Fi',
    });
    expect(result.eligible).toBe(true);
    expect(result.outcome).toBe('match');
    expect(result.priceYouPay).toBe(495);
    expect(result.savings).toBe(5);
    expect(result.notes.join(' ')).toContain('Afterpay');
  });

  it('says no for excluded agency brands such as Apple', () => {
    const result = calcPriceBeat({
      target: 'bing',
      targetPrice: 318,
      competitorPrice: 299,
      brand: 'Apple',
    });
    expect(result.eligible).toBe(false);
    expect(result.outcome).toBe('not-eligible');
    expect(result.priceYouPay).toBe(318);
    expect(result.savings).toBe(0);
    expect(result.headline).toContain('does not price match Apple');
    expect(result.reasons.join(' ')).toContain('agency or proforma');
  });

  it('says no for Dyson, Asko and Miele too', () => {
    for (const brand of ['Dyson', 'Asko', 'Miele']) {
      const result = calcPriceBeat({ target: 'bing', targetPrice: 800, competitorPrice: 700, brand });
      expect(result.outcome).toBe('not-eligible');
    }
  });
});

describe('calcPriceBeat - BCF', () => {
  it('matches the final competitor price including delivery, with no extra percentage', () => {
    const result = calcPriceBeat({
      target: 'bcf',
      targetPrice: 159,
      competitorPrice: 140,
      competitorDelivery: 10,
      competitorName: 'Anaconda',
    });
    expect(result.eligible).toBe(true);
    expect(result.outcome).toBe('match');
    expect(result.priceYouPay).toBe(150);
    expect(result.savings).toBe(9);
    expect(result.beatExtra).toBe(0);
    expect(result.beatPercent).toBeNull();
    expect(result.headline).toContain('should match Anaconda');
    expect(result.notes.join(' ')).toContain('delivery');
  });
});

describe('calcPriceBeat - Rebel Sport', () => {
  it('matches an identical in-stock product and adds delivery', () => {
    const result = calcPriceBeat({
      target: 'rebel',
      targetPrice: 120,
      competitorPrice: 100,
      competitorDelivery: 12,
      competitorName: 'BCF',
    });
    expect(result.eligible).toBe(true);
    expect(result.outcome).toBe('match');
    expect(result.priceYouPay).toBe(112);
    expect(result.savings).toBe(8);
    expect(result.beatExtra).toBe(0);
    expect(result.notes.join(' ')).toContain('delivery');
  });
});

describe('calcPriceBeat - Anaconda', () => {
  it('beats the competitor final price by the published 10%', () => {
    const result = calcPriceBeat({
      target: 'anaconda',
      targetPrice: 200,
      competitorPrice: 150,
      competitorDelivery: 10,
      competitorName: 'BCF',
    });
    expect(result.eligible).toBe(true);
    expect(result.outcome).toBe('beat');
    expect(result.beatPercent).toBe(10);
    expect(result.competitorEffective).toBe(160);
    expect(result.beatExtra).toBe(16);
    expect(result.priceYouPay).toBe(144);
    expect(result.savings).toBe(56);
    expect(result.headline).toContain('beat it by 10%');
    expect(result.headline).toContain('$144.00');
    expect(result.notes.join(' ')).toContain('in store only');
    expect(result.steps.join(' ')).toContain('not available for online purchases');
  });

  it('rounds the 10% beat to cents', () => {
    const result = calcPriceBeat({ target: 'anaconda', targetPrice: 100, competitorPrice: 99.95 });
    expect(result.beatExtra).toBe(9.99);
    expect(result.priceYouPay).toBe(89.96);
    expect(result.savings).toBe(10.04);
  });

  it('still says no when Anaconda is already cheaper', () => {
    const result = calcPriceBeat({ target: 'anaconda', targetPrice: 90, competitorPrice: 150 });
    expect(result.eligible).toBe(false);
    expect(result.outcome).toBe('already-cheaper');
    expect(result.priceYouPay).toBe(90);
  });
});

describe('calcPriceBeat - general', () => {
  it('rounds money to cents', () => {
    const result = calcPriceBeat({ target: 'jb', targetPrice: 100, competitorPrice: 90.05, competitorDelivery: 2.55 });
    expect(result.competitorEffective).toBe(92.6);
    expect(result.savings).toBe(7.4);
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
  });

  it('returns the full policy steps and conditions in every result', () => {
    const result = calcPriceBeat({ target: 'bing', targetPrice: 100, competitorPrice: 80 });
    expect(result.steps).toEqual(POLICIES.bing.claim);
    expect(result.conditions).toEqual(POLICIES.bing.conditions);
    expect(result.exclusions).toEqual(POLICIES.bing.exclusions);
  });

  it('rejects prices of zero, negative numbers and missing values', () => {
    expect(() => calcPriceBeat({ target: 'jb', targetPrice: 0, competitorPrice: 100 })).toThrow(RangeError);
    expect(() => calcPriceBeat({ target: 'jb', targetPrice: 100, competitorPrice: -1 })).toThrow(RangeError);
    expect(() => calcPriceBeat({ target: 'jb', targetPrice: Number.NaN, competitorPrice: 100 })).toThrow(RangeError);
    expect(() => calcPriceBeat({ target: 'jb', targetPrice: 100, competitorPrice: 90, competitorDelivery: -5 })).toThrow(
      RangeError,
    );
  });
});
