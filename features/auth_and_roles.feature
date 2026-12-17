Feature: Accounts, roles, and organizations
  An AllCrew account can lead organizations and be linked to children.
  Leading an organization and being linked to a child are separate relationships
  on the same account. Either one can be added later, in the same organization
  or in another one. The same account can hold both.
  A coach's free organization, its 2 leader seats, its 5 roster children,
  and any waived coach seats follow the free coach sandbox.
  A coach or leader adds each child to the organization's roster.
  A family invite code is tied to one child on that roster.
  When someone redeems it, they become a parent member of the organization
  and are linked to that child.
  A child can be linked to more than one adult: a second parent, a grandparent,
  a guardian, or an older sibling or helper. The child can have at most 4.
  A coach linked to children follows the parent child limit: 1 child free,
  or unlimited own children once that coach has paid or waived AllCrew Pro.
  An account has at most 2 active devices. Sign-in records a device_id.
  The same device_id refreshes that device and does not count as a new one.
  A third distinct device_id revokes the session refreshed least recently.
  That device is unauthorized on its next request because the session was revoked.
  The leader, or an adult already linked to the child, can generate another
  family invite code for that child. Each code is distinct.
  A leader can generate a leader invite code so another coach or leader joins
  with full leader access to that organization.
  Every invite code is 6 characters. Redeeming it records that person,
  and a later redeem is refused.
  A member lists their own organizations, the roster, and the children they
  are linked to. Those lists are how the apps find each record.
  Organizations are a dance or cheer studio, a sports team, a scout troop, or a club.

  Scenario: A coach signs up, logs in, and creates a studio
    When "Avery Coach" signs up as a coach/leader with email "avery@studio.test" and password "correct-horse"
    And "Avery Coach" logs in with email "avery@studio.test" and password "correct-horse"
    And "Avery Coach" creates a "Dance/Cheer Studio" organization named "Northstar Dance"
    Then "Avery Coach" is signed in as a coach/leader
    And "Northstar Dance" is a "Dance/Cheer Studio" organization
    And "Avery Coach" is a leader of "Northstar Dance"

  Scenario: Login rejects a wrong password
    Given "Avery Coach" has signed up as a coach/leader with email "avery@studio.test" and password "correct-horse"
    When "Avery Coach" attempts to log in with email "avery@studio.test" and password "nope-nope"
    Then the action is refused because "the credentials are not valid"

  Scenario: Two devices stay signed in, and a third revokes the oldest session
    When "Jordan Parent" signs up as a parent with email "jordan@family.test" and password "battery-staple"
    And "Jordan Parent" logs in from device id "phone-1" with email "jordan@family.test" and password "battery-staple"
    And "Jordan Parent" logs in from device id "phone-2" with email "jordan@family.test" and password "battery-staple"
    Then "Jordan Parent" has 2 active devices
    And device id "phone-1" is an active device for "Jordan Parent"
    And device id "phone-2" is an active device for "Jordan Parent"
    When "Jordan Parent" logs in from device id "phone-1" with email "jordan@family.test" and password "battery-staple"
    Then "Jordan Parent" has 2 active devices
    And device id "phone-1" is an active device for "Jordan Parent"
    And device id "phone-2" is an active device for "Jordan Parent"
    When "Jordan Parent" logs in from device id "tablet-3" with email "jordan@family.test" and password "battery-staple"
    Then "Jordan Parent" has 2 active devices
    And device id "phone-1" is an active device for "Jordan Parent"
    And device id "tablet-3" is an active device for "Jordan Parent"
    And device id "phone-2" is not an active device for "Jordan Parent"
    When "Jordan Parent" calls the API from device id "phone-2"
    Then the action is refused because "the session was revoked"
    When "Jordan Parent" calls the API from device id "tablet-3"
    Then the call from device id "tablet-3" is allowed for "Jordan Parent"

  Scenario: A parent redeems a child's invite and is linked to that child
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    When "Avery Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Riverside Soccer"
    And "Avery Coach" generates a family invite code for "Sam" in "Riverside Soccer"
    Then the family invite code for "Sam" in "Riverside Soccer" is tied to "Sam"
    And the family invite code for "Sam" in "Riverside Soccer" is 6 characters
    And the family invite code for "Sam" in "Riverside Soccer" has not been redeemed
    When "Jordan Parent" signs up as a parent with email "jordan@family.test" and password "battery-staple"
    And "Jordan Parent" logs in with email "jordan@family.test" and password "battery-staple"
    And "Jordan Parent" redeems the family invite code for "Sam" in "Riverside Soccer"
    Then "Jordan Parent" is signed in as a parent
    And "Jordan Parent" is a parent member of "Riverside Soccer"
    And "Jordan Parent" is linked to "Sam" in "Riverside Soccer"
    And "Jordan Parent" is not a leader of "Riverside Soccer"
    And "Sam" is on the roster of "Riverside Soccer"
    And "Sam" was born on "2016-04-02"
    And that family invite code records "Jordan Parent" as its redeemer

  Scenario: A parent cannot add a child to the roster
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Avery Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Riverside Soccer"
    And "Jordan Parent" is linked to "Sam" in "Riverside Soccer"
    When "Jordan Parent" attempts to add the child "Riley" born on "2018-01-15" to the roster of "Riverside Soccer"
    Then the action is refused because "only a coach or leader adds children to the roster"
    And "Riley" is not on the roster of "Riverside Soccer"

  Scenario: An unknown invite code is refused
    Given "Jordan Parent" is a signed-in parent
    When "Jordan Parent" attempts to redeem invite code "ZZZZZZ"
    Then the action is refused because "the invite code is not valid"

  Scenario Outline: A leader or a linked adult can invite another adult to the same child
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Avery Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Riverside Soccer"
    And "Jordan Parent" redeemed a family invite code for "Sam" in "Riverside Soccer"
    And "Casey Parent" is a signed-in parent
    When "<inviter>" generates a family invite code for "Sam" in "Riverside Soccer"
    And "<adult>" redeems that family invite code
    Then "<adult>" is linked to "Sam" in "Riverside Soccer"
    And "<adult>" is a parent member of "Riverside Soccer"
    And "<adult>" is not a leader of "Riverside Soccer"
    And "Jordan Parent" is linked to "Sam" in "Riverside Soccer"
    And that family invite code records "<adult>" as its redeemer
    And that family invite code is not the family invite code redeemed by "Jordan Parent" for "Sam"
    When "Casey Parent" attempts to redeem the family invite code redeemed by "<adult>" for "Sam"
    Then the action is refused because "the invite code has already been redeemed"
    And "Casey Parent" is not linked to "Sam" in "Riverside Soccer"

    Examples:
      | inviter       | adult             |
      | Avery Coach   | Morgan Parent     |
      | Jordan Parent | Pat Guardian      |
      | Avery Coach   | Alex Helper       |
      | Jordan Parent | Robin Grandparent |

  Scenario: A fifth linked adult is refused
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Avery Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Riverside Soccer"
    And "Jordan Parent" redeemed a family invite code for "Sam" in "Riverside Soccer"
    When "Avery Coach" generates a family invite code for "Sam" in "Riverside Soccer"
    And "Morgan Parent" redeems that family invite code
    And "Avery Coach" generates a family invite code for "Sam" in "Riverside Soccer"
    And "Pat Guardian" redeems that family invite code
    And "Avery Coach" generates a family invite code for "Sam" in "Riverside Soccer"
    And "Alex Helper" redeems that family invite code
    Then "Sam" has 4 linked adults in "Riverside Soccer"
    And "Jordan Parent" is linked to "Sam" in "Riverside Soccer"
    And "Morgan Parent" is linked to "Sam" in "Riverside Soccer"
    And "Pat Guardian" is linked to "Sam" in "Riverside Soccer"
    And "Alex Helper" is linked to "Sam" in "Riverside Soccer"
    When "Avery Coach" generates a family invite code for "Sam" in "Riverside Soccer"
    And "Robin Grandparent" attempts to redeem that family invite code
    Then the action is refused because "a child can have 4 linked adults"
    And "Robin Grandparent" is not linked to "Sam" in "Riverside Soccer"
    And "Sam" has 4 linked adults in "Riverside Soccer"

  Scenario: A leader invite adds another coach with full leader access
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Casey Coach" is a signed-in coach/leader
    When "Avery Coach" generates a leader invite code for "Northstar Dance"
    Then the leader invite code for "Northstar Dance" is 6 characters
    When "Blake Coach" signs up as a coach/leader with email "blake@studio.test" and password "correct-horse"
    And "Blake Coach" logs in with email "blake@studio.test" and password "correct-horse"
    And "Blake Coach" redeems the leader invite code for "Northstar Dance"
    Then "Blake Coach" is a leader of "Northstar Dance"
    And "Avery Coach" is a leader of "Northstar Dance"
    And that leader invite code records "Blake Coach" as its redeemer
    When "Blake Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Northstar Dance"
    Then "Sam" is on the roster of "Northstar Dance"
    And "Blake Coach" is not linked to "Sam" in "Northstar Dance"
    When "Blake Coach" schedules a "Performance" named "Spring Recital" for "Northstar Dance" on "2026-05-16" from "18:00" to "20:30" at "Main Hall"
    Then the group schedule for "Northstar Dance" includes the "Performance" "Spring Recital" on "2026-05-16" from "18:00" to "20:30"
    When "Casey Coach" attempts to redeem the leader invite code redeemed by "Blake Coach" for "Northstar Dance"
    Then the action is refused because "the invite code has already been redeemed"
    And "Casey Coach" is not a leader of "Northstar Dance"

  Scenario: A leader can be linked to their own child in that organization
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    When "Avery Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Riverside Soccer"
    And "Avery Coach" links their account to "Sam" in "Riverside Soccer"
    Then "Avery Coach" is a leader of "Riverside Soccer"
    And "Avery Coach" is linked to "Sam" in "Riverside Soccer"
    And "Avery Coach" does not need the "pro" entitlement

  Scenario: A leader can be linked to a child in another organization
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Blake Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Blake Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Riverside Soccer"
    And "Blake Coach" generates a family invite code for "Sam" in "Riverside Soccer"
    When "Avery Coach" redeems the family invite code for "Sam" in "Riverside Soccer"
    Then "Avery Coach" is a leader of "Northstar Dance"
    And "Avery Coach" is a parent member of "Riverside Soccer"
    And "Avery Coach" is linked to "Sam" in "Riverside Soccer"
    And "Avery Coach" does not need the "pro" entitlement

  Scenario: A linked parent can also lead an organization
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Avery Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Riverside Soccer"
    And "Jordan Parent" is linked to "Sam" in "Riverside Soccer"
    When "Jordan Parent" creates a "Club" organization named "Robotics Club"
    Then "Jordan Parent" is a leader of "Robotics Club"
    And "Jordan Parent" is a parent member of "Riverside Soccer"
    And "Jordan Parent" is linked to "Sam" in "Riverside Soccer"
    And "Jordan Parent" does not need the "pro" entitlement

  Scenario: A member lists their own organizations and children
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Avery Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Riverside Soccer"
    And "Jordan Parent" is linked to "Sam" in "Riverside Soccer"
    When "Avery Coach" lists their organizations
    Then their organizations include "Riverside Soccer"
    When "Avery Coach" lists the roster of "Riverside Soccer"
    Then the roster of "Riverside Soccer" includes "Sam"
    When "Jordan Parent" lists their organizations
    Then their organizations include "Riverside Soccer"
    When "Jordan Parent" lists their children
    Then their children include "Sam" in "Riverside Soccer"

  Scenario Outline: A coach can create each organization type
    Given "Avery Coach" is a signed-in coach/leader
    When "Avery Coach" creates a "<type>" organization named "<name>"
    Then "<name>" is a "<type>" organization
    And "Avery Coach" is a leader of "<name>"

    Examples:
      | type               | name             |
      | Dance/Cheer Studio | Northstar Dance  |
      | Sports Team        | Riverside Soccer |
      | Scout Troop        | Troop 42         |
      | Club               | Robotics Club    |
