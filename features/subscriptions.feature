Feature: Free tier and AllCrew Pro
  Coaches and leaders use every AllCrew tool at no charge.
  A parent on the Free tier may belong to 1 organization, link 1 child,
  view that organization's group schedule, and complete that child's checklists.
  AllCrew Pro is the RevenueCat entitlement "pro", offered at $6.99 per month
  or $59.99 per year, with a 7-day free trial.
  Pro parents may join more organizations, link more children, book private
  sessions, and open the multi-child family timeline.
  When a trial or paid period ends, new Pro actions are refused.
  Memberships and children already on the account stay in place.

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
    And "Jordan Parent" is a Free parent in "Riverside Soccer" with child "Sam"
    And "Avery Coach" has an open private session for "Riverside Soccer" on "2026-05-04" from "15:00" to "15:45" in "Field House"
    When "Jordan Parent" attempts to join "Robotics Club" with its invite code
    Then the action is refused because "the Free tier allows 1 organization"
    When "Jordan Parent" attempts to link the child "Riley" born on "2018-01-15" to "Riverside Soccer"
    Then the action is refused because "the Free tier allows 1 child"
    When "Jordan Parent" attempts to book the "15:00" to "15:45" session in "Field House" for "Sam" with driver "Jordan Parent"
    Then the action is refused because "private sessions require AllCrew Pro"
    When "Jordan Parent" attempts to open the family timeline
    Then the action is refused because "the family timeline requires AllCrew Pro"

  Scenario: AllCrew Pro removes the parent limits
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Blake Coach" leads the "Club" organization "Robotics Club"
    And "Avery Coach" has an open private session for "Riverside Soccer" on "2026-05-04" from "15:00" to "15:45" in "Field House"
    And "Avery Coach" schedules a "Tournament" named "City Cup" for "Riverside Soccer" on "2026-06-02" from "09:00" to "12:00" at "Field 1"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Riverside Soccer" with children "Sam" and "Riley"
    When "Jordan Parent" joins "Robotics Club" with its invite code
    And "Jordan Parent" books the "15:00" to "15:45" session in "Field House" for "Sam" with driver "Jordan Parent"
    And "Jordan Parent" opens the family timeline
    Then "Jordan Parent" is a parent member of "Robotics Club"
    And "Riley" is a child of "Jordan Parent" in "Riverside Soccer"
    And the session is booked for "Sam"
    And the family timeline includes "Sam" and "Riley"

  Scenario: A 7-day trial grants Pro and then returns the parent to Free
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Blake Coach" leads the "Club" organization "Robotics Club"
    And "Jordan Parent" is a Free parent in "Riverside Soccer" with child "Sam"
    And the current date is "2026-05-01"
    When "Jordan Parent" starts the 7-day AllCrew Pro trial
    Then "Jordan Parent" has the "pro" entitlement
    When the current date is "2026-05-07"
    Then "Jordan Parent" has the "pro" entitlement
    When "Jordan Parent" joins "Robotics Club" with its invite code
    Then "Jordan Parent" is a parent member of "Robotics Club"
    When the current date is "2026-05-08"
    Then "Jordan Parent" does not have the "pro" entitlement
    When "Jordan Parent" attempts to link the child "Riley" born on "2018-01-15" to "Riverside Soccer"
    Then the action is refused because "the Free tier allows 1 child"

  Scenario: A paid Pro period expires back to the Free tier
    Given "Jordan Parent" has AllCrew Pro until "2026-06-01"
    And the current date is "2026-05-20"
    Then "Jordan Parent" has the "pro" entitlement
    When the current date is "2026-06-01"
    Then "Jordan Parent" does not have the "pro" entitlement
