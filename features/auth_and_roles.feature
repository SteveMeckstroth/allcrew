Feature: Accounts, roles, and organizations
  An AllCrew account is either a Coach/Leader or a Parent.
  A Coach/Leader creates an organization and receives a 6-character invite code.
  Organizations are a dance or cheer studio, a sports team, a scout troop, or a club.
  A parent joins with that invite code and links a child to the organization.

  Scenario: A coach signs up, logs in, and creates a studio
    When "Avery Coach" signs up as a coach/leader with email "avery@studio.test" and password "correct-horse"
    And "Avery Coach" logs in with email "avery@studio.test" and password "correct-horse"
    And "Avery Coach" creates a "Dance/Cheer Studio" organization named "Northstar Dance"
    Then "Avery Coach" is signed in as a coach/leader
    And "Northstar Dance" is a "Dance/Cheer Studio" organization
    And "Northstar Dance" has a 6-character invite code
    And "Avery Coach" is a leader of "Northstar Dance"

  Scenario: Login rejects a wrong password
    Given "Avery Coach" has signed up as a coach/leader with email "avery@studio.test" and password "correct-horse"
    When "Avery Coach" attempts to log in with email "avery@studio.test" and password "nope-nope"
    Then the action is refused because "the credentials are not valid"

  Scenario: A parent joins with an invite code and links a child
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    When "Jordan Parent" signs up as a parent with email "jordan@family.test" and password "battery-staple"
    And "Jordan Parent" logs in with email "jordan@family.test" and password "battery-staple"
    And "Jordan Parent" joins "Riverside Soccer" with its invite code
    And "Jordan Parent" links the child "Sam" born on "2016-04-02" to "Riverside Soccer"
    Then "Jordan Parent" is signed in as a parent
    And "Jordan Parent" is a parent member of "Riverside Soccer"
    And "Sam" is a child of "Jordan Parent" in "Riverside Soccer"
    And "Sam" was born on "2016-04-02"

  Scenario: A parent cannot join with an unknown invite code
    Given "Jordan Parent" is a signed-in parent
    When "Jordan Parent" attempts to join with invite code "ZZZZZZ"
    Then the action is refused because "the invite code is not valid"

  Scenario Outline: A coach can create each organization type
    Given "Avery Coach" is a signed-in coach/leader
    When "Avery Coach" creates a "<type>" organization named "<name>"
    Then "<name>" is a "<type>" organization
    And "<name>" has a 6-character invite code
    And "Avery Coach" is a leader of "<name>"

    Examples:
      | type               | name             |
      | Dance/Cheer Studio | Northstar Dance  |
      | Sports Team        | Riverside Soccer |
      | Scout Troop        | Troop 42         |
      | Club               | Robotics Club    |
