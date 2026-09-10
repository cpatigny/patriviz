import { getJourneyMilestones } from './journey-policy';

const baseline = {
  signupPending: false,
  signupClaimed: false,
  activationBaseline: false,
  activationClaimed: false,
  paymentBaseline: false,
  paymentClaimed: false,
};

describe('profile acquisition milestones', () => {
  it('counts signup only when Auth.js recorded an actual new user', () => {
    expect(
      getJourneyMilestones(baseline, {
        hasValuation: false,
        hasPayment: false,
      }),
    ).toEqual([]);
    expect(
      getJourneyMilestones(
        { ...baseline, signupPending: true },
        { hasValuation: false, hasPayment: false },
      ),
    ).toEqual(['signup_completed']);
  });
  it('emits new activation and confirmed payment once, never historical baselines', () => {
    expect(
      getJourneyMilestones(baseline, { hasValuation: true, hasPayment: true }),
    ).toEqual(['portfolio_activated', 'subscription_paid']);
    expect(
      getJourneyMilestones(
        { ...baseline, activationBaseline: true, paymentBaseline: true },
        { hasValuation: true, hasPayment: true },
      ),
    ).toEqual([]);
    expect(
      getJourneyMilestones(
        {
          ...baseline,
          activationClaimed: true,
          paymentClaimed: true,
          signupPending: true,
          signupClaimed: true,
        },
        { hasValuation: true, hasPayment: true },
      ),
    ).toEqual([]);
  });
});
