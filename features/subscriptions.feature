Feature: Free tier and AllCrew Pro
  AllCrew Pro is the RevenueCat entitlement "pro", offered at $6.99 per month
  or $59.99 per year, with a 7-day free trial.
  A parent or guardian on the Free tier may be linked to 1 organization and 1 child,
  view that organization's group schedule, and complete that child's checklists.
  Those limits count the organizations and children on parent and guardian links.
  Redeeming a family invite code is how another organization or child is linked.
  An invite into a new organization is refused because the Free tier allows 1 organization.
  An invite for another child in an organization they already belong to is refused
  because the Free tier allows 1 child.
  Pro parents and guardians may be linked to more organizations and more children,
  book private sessions, and open the multi-child family timeline.
  A free trial is not a paid subscription.
  When a trial or paid period ends, new Pro actions are refused.
  Memberships and children already on the account stay in place.

  A coach can create 1 organization in the free coach sandbox.
  That organization includes 2 coaches or leaders and 5 roster children,
  and those sandbox limits do not expire.
  Creating another organization on the sandbox is refused.
  The new organization also has a 14-day full-roster setup window, including
  the day it is created, so a larger team can load its roster and try the app
  before parents subscribe. The window lifts the 5-child cap and leaves the
  2-coach cap in place. Children rostered during the window stay afterwards.
  After the window, another child beyond 5 waits until the roster is unlocked.

  The roster unlocks when the organization has 3 active paying AllCrew Pro parents
  or a coach of that organization has an active paid AllCrew Pro subscription.
  Paying parents are paid subscriptions in that organization. A free trial does
  not count, and a coach's own subscription is not one of the 3 parents.
  With 3 paying parents, up to 2 coaches or leaders have AllCrew Pro waived at $0.
  Every 3 additional paying parents waive 1 more coach seat, so 5 paying parents
  still waive 2 seats, 6 waive 3, 8 waive 3, and 9 waive 4.
  A coach beyond those seats needs an active paid AllCrew Pro subscription,
  or enough paying parents to open another seat.
  One coach's paid subscription unlocks the roster for the organization and
  does not waive Pro for the other coaches.
  When paying parents fall below 3 and no coach has paid Pro, the waiver ends
  and new children beyond 5 are refused. Children already on the roster stay.

  A coach who is also linked to children follows the parent rule for those
  children: 1 child on the Free tier, and unlimited own children once that coach
  has AllCrew Pro, whether they pay for it or the organization waives it.

  Scenario: AllCrew Pro is offered as entitlement "pro"
    Then the AllCrew Pro entitlement id is "pro"
    And the AllCrew Pro monthly price is "$6.99"
    And the AllCrew Pro annual price is "$59.99"
    And the AllCrew Pro trial length is 7 days

  Scenario: A coach does not need a subscription
    Given "Avery Coach" is a signed-in coach/leader
    When "Avery Coach" creates a "Club" organization named "Robotics Club"
    And "Avery Coach" posts an open private session for "Robotics Club" on "2026-05-04" from "15:00" to "15:45" in "Lab"
    Then both actions succeed
    And "Avery Coach" does not need the "pro" entitlement

  Scenario: A sandbox coach can also be a Free parent of 1 child
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Blake Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Casey Coach" leads the "Club" organization "Robotics Club"
    And "Blake Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Riverside Soccer"
    And "Blake Coach" adds the child "Riley" born on "2018-01-15" to the roster of "Riverside Soccer"
    And "Casey Coach" adds the child "Quinn" born on "2017-03-09" to the roster of "Robotics Club"
    And "Avery Coach" is a Free parent linked to "Sam" in "Riverside Soccer"
    And "Blake Coach" generates a family invite code for "Riley" in "Riverside Soccer"
    And "Casey Coach" generates a family invite code for "Quinn" in "Robotics Club"
    When "Avery Coach" schedules a "Performance" named "Spring Recital" for "Northstar Dance" on "2026-05-16" from "18:00" to "20:30" at "Main Hall"
    And "Avery Coach" posts an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio A"
    Then both actions succeed
    And "Avery Coach" does not need the "pro" entitlement
    And "Avery Coach" is a leader of "Northstar Dance"
    And "Avery Coach" is linked to "Sam" in "Riverside Soccer"
    When "Avery Coach" attempts to redeem the family invite code for "Riley" in "Riverside Soccer"
    Then the action is refused because "the Free tier allows 1 child"
    And "Avery Coach" is not linked to "Riley" in "Riverside Soccer"
    When "Avery Coach" attempts to redeem the family invite code for "Quinn" in "Robotics Club"
    Then the action is refused because "the Free tier allows 1 organization"
    And "Avery Coach" is not linked to "Quinn" in "Robotics Club"

  Scenario: A free parent can view the group schedule
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Jordan Parent" is a Free parent in "Riverside Soccer" with child "Sam"
    And "Avery Coach" schedules a "Tournament" named "City Cup" for "Riverside Soccer" on "2026-06-01" from "09:00" to "12:00" at "Field 1"
    When "Jordan Parent" views the group schedule for "Riverside Soccer"
    Then the group schedule is visible
    And the group schedule includes the "Tournament" "City Cup"

  Scenario: A free parent cannot exceed the free-tier limits
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Blake Coach" leads the "Club" organization "Robotics Club"
    And "Avery Coach" adds the child "Riley" born on "2018-01-15" to the roster of "Riverside Soccer"
    And "Avery Coach" generates a family invite code for "Riley" in "Riverside Soccer"
    And "Blake Coach" adds the child "Quinn" born on "2017-03-09" to the roster of "Robotics Club"
    And "Blake Coach" generates a family invite code for "Quinn" in "Robotics Club"
    And "Jordan Parent" is a Free parent in "Riverside Soccer" with child "Sam"
    And "Avery Coach" has an open private session for "Riverside Soccer" on "2026-05-04" from "15:00" to "15:45" in "Field House"
    When "Jordan Parent" attempts to redeem the family invite code for "Quinn" in "Robotics Club"
    Then the action is refused because "the Free tier allows 1 organization"
    And "Jordan Parent" is not linked to "Quinn" in "Robotics Club"
    When "Jordan Parent" attempts to redeem the family invite code for "Riley" in "Riverside Soccer"
    Then the action is refused because "the Free tier allows 1 child"
    And "Jordan Parent" is not linked to "Riley" in "Riverside Soccer"
    When "Jordan Parent" attempts to book the "15:00" to "15:45" session in "Field House" for "Sam" with driver "Jordan Parent"
    Then the action is refused because "private sessions require AllCrew Pro"
    When "Jordan Parent" attempts to open the family timeline
    Then the action is refused because "the family timeline requires AllCrew Pro"

  Scenario: AllCrew Pro removes the parent limits
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Blake Coach" leads the "Club" organization "Robotics Club"
    And "Blake Coach" adds the child "Quinn" born on "2017-03-09" to the roster of "Robotics Club"
    And "Blake Coach" generates a family invite code for "Quinn" in "Robotics Club"
    And "Avery Coach" has an open private session for "Riverside Soccer" on "2026-05-04" from "15:00" to "15:45" in "Field House"
    And "Avery Coach" schedules a "Tournament" named "City Cup" for "Riverside Soccer" on "2026-06-02" from "09:00" to "12:00" at "Field 1"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Riverside Soccer" with children "Sam" and "Riley"
    When "Jordan Parent" redeems the family invite code for "Quinn" in "Robotics Club"
    And "Jordan Parent" books the "15:00" to "15:45" session in "Field House" for "Sam" with driver "Jordan Parent"
    And "Jordan Parent" opens the family timeline
    Then "Jordan Parent" is a parent member of "Robotics Club"
    And "Jordan Parent" is linked to "Quinn" in "Robotics Club"
    And "Jordan Parent" is linked to "Sam" in "Riverside Soccer"
    And "Jordan Parent" is linked to "Riley" in "Riverside Soccer"
    And the session is booked for "Sam"
    And the family timeline includes "Sam" and "Riley"

  Scenario: A 7-day trial grants Pro and then returns the parent to Free
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Blake Coach" leads the "Club" organization "Robotics Club"
    And "Blake Coach" adds the child "Quinn" born on "2017-03-09" to the roster of "Robotics Club"
    And "Blake Coach" generates a family invite code for "Quinn" in "Robotics Club"
    And "Avery Coach" adds the child "Riley" born on "2018-01-15" to the roster of "Riverside Soccer"
    And "Avery Coach" generates a family invite code for "Riley" in "Riverside Soccer"
    And "Jordan Parent" is a Free parent in "Riverside Soccer" with child "Sam"
    And the current date is "2026-05-01"
    When "Jordan Parent" starts the 7-day AllCrew Pro trial
    Then "Jordan Parent" has the "pro" entitlement
    When the current date is "2026-05-07"
    Then "Jordan Parent" has the "pro" entitlement
    When "Jordan Parent" redeems the family invite code for "Quinn" in "Robotics Club"
    Then "Jordan Parent" is a parent member of "Robotics Club"
    And "Jordan Parent" is linked to "Quinn" in "Robotics Club"
    When the current date is "2026-05-08"
    Then "Jordan Parent" does not have the "pro" entitlement
    And "Jordan Parent" is a parent member of "Robotics Club"
    And "Jordan Parent" is linked to "Sam" in "Riverside Soccer"
    And "Jordan Parent" is linked to "Quinn" in "Robotics Club"
    When "Jordan Parent" attempts to redeem the family invite code for "Riley" in "Riverside Soccer"
    Then the action is refused because "the Free tier allows 1 child"
    And "Jordan Parent" is not linked to "Riley" in "Riverside Soccer"

  Scenario: A paid Pro period expires back to the Free tier
    Given "Jordan Parent" has AllCrew Pro until "2026-06-01"
    And the current date is "2026-05-20"
    Then "Jordan Parent" has the "pro" entitlement
    When the current date is "2026-06-01"
    Then "Jordan Parent" does not have the "pro" entitlement

  Scenario: The free coach sandbox is 1 organization, 2 coaches, and 5 children
    Given the current date is "2026-05-01"
    And "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    When the current date is "2026-08-01"
    And "Avery Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Riverside Soccer"
    And "Avery Coach" adds the child "Riley" born on "2018-01-15" to the roster of "Riverside Soccer"
    And "Avery Coach" adds the child "Quinn" born on "2017-03-09" to the roster of "Riverside Soccer"
    And "Avery Coach" adds the child "Taylor" born on "2015-06-01" to the roster of "Riverside Soccer"
    And "Avery Coach" adds the child "Drew" born on "2014-11-11" to the roster of "Riverside Soccer"
    Then the roster of "Riverside Soccer" has 5 children
    And "Avery Coach" does not need the "pro" entitlement
    When "Avery Coach" attempts to add the child "Jamie" born on "2013-02-02" to the roster of "Riverside Soccer"
    Then the action is refused because "the free coach sandbox allows 5 children"
    And "Jamie" is not on the roster of "Riverside Soccer"
    When "Avery Coach" generates a leader invite code for "Riverside Soccer"
    And "Blake Coach" redeems that leader invite code
    Then "Blake Coach" is a leader of "Riverside Soccer"
    And "Riverside Soccer" has 2 coaches in the free coach sandbox
    When "Avery Coach" generates a leader invite code for "Riverside Soccer"
    And "Casey Coach" attempts to redeem that leader invite code
    Then the action is refused because "the free coach sandbox allows 2 coaches"
    And "Casey Coach" is not a leader of "Riverside Soccer"
    When "Avery Coach" attempts to create a "Club" organization named "Robotics Club"
    Then the action is refused because "the free coach sandbox allows 1 organization"
    And "Avery Coach" is a leader of "Riverside Soccer"

  Scenario: A new organization has 14 days to load a larger roster
    Given the current date is "2026-05-01"
    And "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Avery Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Riverside Soccer"
    And "Avery Coach" adds the child "Riley" born on "2018-01-15" to the roster of "Riverside Soccer"
    And "Avery Coach" adds the child "Quinn" born on "2017-03-09" to the roster of "Riverside Soccer"
    And "Avery Coach" adds the child "Taylor" born on "2015-06-01" to the roster of "Riverside Soccer"
    And "Avery Coach" adds the child "Drew" born on "2014-11-11" to the roster of "Riverside Soccer"
    When "Avery Coach" adds the child "Jamie" born on "2013-02-02" to the roster of "Riverside Soccer"
    Then "Jamie" is on the roster of "Riverside Soccer"
    And the roster of "Riverside Soccer" has 6 children
    When the current date is "2026-05-14"
    And "Avery Coach" adds the child "Reese" born on "2012-07-07" to the roster of "Riverside Soccer"
    Then "Reese" is on the roster of "Riverside Soccer"
    When the current date is "2026-05-15"
    And "Avery Coach" attempts to add the child "Sky" born on "2011-09-09" to the roster of "Riverside Soccer"
    Then the action is refused because "the free coach sandbox allows 5 children"
    And "Sky" is not on the roster of "Riverside Soccer"
    And the roster of "Riverside Soccer" has 7 children
    When "Avery Coach" generates a leader invite code for "Riverside Soccer"
    And "Blake Coach" redeems that leader invite code
    Then "Blake Coach" is a leader of "Riverside Soccer"
    When "Avery Coach" generates a leader invite code for "Riverside Soccer"
    And "Casey Coach" attempts to redeem that leader invite code
    Then the action is refused because "the free coach sandbox allows 2 coaches"
    And "Casey Coach" is not a leader of "Riverside Soccer"

  Scenario: A free trial does not count as a paying parent
    Given the current date is "2026-05-01"
    And "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And the current date is "2026-05-15"
    And "Avery Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Riverside Soccer"
    And "Avery Coach" adds the child "Riley" born on "2018-01-15" to the roster of "Riverside Soccer"
    And "Avery Coach" adds the child "Quinn" born on "2017-03-09" to the roster of "Riverside Soccer"
    And "Avery Coach" adds the child "Taylor" born on "2015-06-01" to the roster of "Riverside Soccer"
    And "Avery Coach" adds the child "Drew" born on "2014-11-11" to the roster of "Riverside Soccer"
    And "Morgan Parent" is an active paying AllCrew Pro parent in "Riverside Soccer"
    And "Pat Guardian" is an active paying AllCrew Pro parent in "Riverside Soccer"
    And "Jordan Parent" is a parent member of "Riverside Soccer" on the AllCrew Pro trial
    Then "Riverside Soccer" has 2 active paying AllCrew Pro parents
    And "Riverside Soccer" has 0 waived coach seats
    When "Avery Coach" attempts to add the child "Jamie" born on "2013-02-02" to the roster of "Riverside Soccer"
    Then the action is refused because "the free coach sandbox allows 5 children"
    And "Avery Coach" does not have AllCrew Pro waived

  Scenario: Three paying parents unlock the roster and waive 2 coach seats
    Given the full-roster setup window for "Riverside Soccer" has ended
    And "Avery Coach" is a leader of "Riverside Soccer"
    And "Blake Coach" is a leader of "Riverside Soccer"
    And the roster of "Riverside Soccer" has 5 children
    And "Riverside Soccer" has 3 active paying AllCrew Pro parents
    Then the roster of "Riverside Soccer" is unlocked
    And "Riverside Soccer" has 2 waived coach seats
    And a waived coach seat costs "$0"
    And "Avery Coach" has AllCrew Pro waived
    And "Blake Coach" has AllCrew Pro waived
    When "Avery Coach" adds the child "Jamie" born on "2013-02-02" to the roster of "Riverside Soccer"
    Then "Jamie" is on the roster of "Riverside Soccer"
    When "Casey Coach" attempts to redeem a new leader invite code for "Riverside Soccer"
    Then the action is refused because "the organization has no open coach seat"
    And "Casey Coach" is not a leader of "Riverside Soccer"

  Scenario Outline: Paying parents waive one more coach seat every 3 parents
    Given the full-roster setup window for "Riverside Soccer" has ended
    And "Riverside Soccer" has <paying> active paying AllCrew Pro parents
    Then "Riverside Soccer" has <seats> waived coach seats
    And the roster of "Riverside Soccer" is unlocked
    And a waived coach seat costs "$0"

    Examples:
      | paying | seats |
      | 3      | 2     |
      | 5      | 2     |
      | 6      | 3     |
      | 8      | 3     |
      | 9      | 4     |

  Scenario: A coach's paid Pro unlocks the roster without 3 paying parents
    Given the full-roster setup window for "Riverside Soccer" has ended
    And "Avery Coach" is a leader of "Riverside Soccer"
    And "Blake Coach" is a leader of "Riverside Soccer"
    And the roster of "Riverside Soccer" has 5 children
    And "Riverside Soccer" has 0 active paying AllCrew Pro parents
    And "Avery Coach" has a paid AllCrew Pro subscription
    When "Avery Coach" adds the child "Jamie" born on "2013-02-02" to the roster of "Riverside Soccer"
    Then "Jamie" is on the roster of "Riverside Soccer"
    And the roster of "Riverside Soccer" is unlocked
    And "Avery Coach" has the "pro" entitlement
    And "Blake Coach" does not have AllCrew Pro waived
    And "Riverside Soccer" has 0 waived coach seats

  Scenario: A coach's free trial does not unlock the roster
    Given the full-roster setup window for "Riverside Soccer" has ended
    And "Avery Coach" is a leader of "Riverside Soccer"
    And the roster of "Riverside Soccer" has 5 children
    And "Riverside Soccer" has 0 active paying AllCrew Pro parents
    And "Avery Coach" is on the AllCrew Pro trial
    When "Avery Coach" attempts to add the child "Jamie" born on "2013-02-02" to the roster of "Riverside Soccer"
    Then the action is refused because "the free coach sandbox allows 5 children"
    And "Jamie" is not on the roster of "Riverside Soccer"
    And "Avery Coach" does not have AllCrew Pro waived

  Scenario: A third coach can join with their own paid Pro
    Given the full-roster setup window for "Riverside Soccer" has ended
    And "Avery Coach" is a leader of "Riverside Soccer"
    And "Blake Coach" is a leader of "Riverside Soccer"
    And "Riverside Soccer" has 0 active paying AllCrew Pro parents
    And "Casey Coach" has a paid AllCrew Pro subscription
    When "Casey Coach" redeems a new leader invite code for "Riverside Soccer"
    Then "Casey Coach" is a leader of "Riverside Soccer"
    And "Casey Coach" has the "pro" entitlement
    And "Casey Coach" does not have AllCrew Pro waived

  Scenario: Six paying parents open a third waived coach seat
    Given the full-roster setup window for "Riverside Soccer" has ended
    And "Avery Coach" is a leader of "Riverside Soccer"
    And "Blake Coach" is a leader of "Riverside Soccer"
    And "Riverside Soccer" has 6 active paying AllCrew Pro parents
    And "Casey Coach" does not have a paid AllCrew Pro subscription
    When "Casey Coach" redeems a new leader invite code for "Riverside Soccer"
    Then "Casey Coach" is a leader of "Riverside Soccer"
    And "Riverside Soccer" has 3 waived coach seats
    And "Casey Coach" has AllCrew Pro waived
    And a waived coach seat costs "$0"

  Scenario: A coach's paid Pro lifts the limit on their own children
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Avery Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Riverside Soccer"
    And "Avery Coach" adds the child "Riley" born on "2018-01-15" to the roster of "Riverside Soccer"
    And "Avery Coach" links their account to "Sam" in "Riverside Soccer"
    And "Avery Coach" has a paid AllCrew Pro subscription
    When "Avery Coach" links their account to "Riley" in "Riverside Soccer"
    Then "Avery Coach" is linked to "Sam" in "Riverside Soccer"
    And "Avery Coach" is linked to "Riley" in "Riverside Soccer"

  Scenario: A waived coach seat lifts that coach's own child limit
    Given "Blake Coach" leads the "Club" organization "Robotics Club"
    And "Blake Coach" adds the child "Quinn" born on "2017-03-09" to the roster of "Robotics Club"
    And "Blake Coach" adds the child "Taylor" born on "2015-06-01" to the roster of "Robotics Club"
    And "Blake Coach" links their account to "Quinn" in "Robotics Club"
    And "Robotics Club" has 3 active paying AllCrew Pro parents
    And "Blake Coach" has AllCrew Pro waived
    When "Blake Coach" links their account to "Taylor" in "Robotics Club"
    Then "Blake Coach" is linked to "Quinn" in "Robotics Club"
    And "Blake Coach" is linked to "Taylor" in "Robotics Club"

  Scenario: Losing the third paying parent ends the waiver and locks new roster growth
    Given the full-roster setup window for "Riverside Soccer" has ended
    And "Avery Coach" is a leader of "Riverside Soccer"
    And "Sam" is on the roster of "Riverside Soccer"
    And "Riley" is on the roster of "Riverside Soccer"
    And "Avery Coach" is linked to "Sam" in "Riverside Soccer"
    And the roster of "Riverside Soccer" has 6 children
    And "Riverside Soccer" has 3 active paying AllCrew Pro parents
    And "Avery Coach" has AllCrew Pro waived
    When "Riverside Soccer" drops to 2 active paying AllCrew Pro parents
    Then "Riverside Soccer" has 2 active paying AllCrew Pro parents
    And "Avery Coach" does not have AllCrew Pro waived
    And the roster of "Riverside Soccer" has 6 children
    When "Avery Coach" attempts to add the child "Jamie" born on "2013-02-02" to the roster of "Riverside Soccer"
    Then the action is refused because "the free coach sandbox allows 5 children"
    And the roster of "Riverside Soccer" has 6 children
    When "Avery Coach" attempts to link their account to "Riley" in "Riverside Soccer"
    Then the action is refused because "the Free tier allows 1 child"
    And "Avery Coach" is linked to "Sam" in "Riverside Soccer"
    And "Avery Coach" is a leader of "Riverside Soccer"
