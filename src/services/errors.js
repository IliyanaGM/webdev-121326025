export class EventNotFound extends Error {
  constructor(message = 'Event not found') {
    super(message);
    this.name = 'EventNotFound';
  }
}

export class EventInPast extends Error {
  constructor(message = 'This event has already taken place') {
    super(message);
    this.name = 'EventInPast';
  }
}

export class EventFull extends Error {
  constructor(message = 'No places left') {
    super(message);
    this.name = 'EventFull';
  }
}

export class AlreadySignedUp extends Error {
  constructor(message = 'You are already signed up') {
    super(message);
    this.name = 'AlreadySignedUp';
  }
}

export class SignUpNotFound extends Error {
  constructor(message = 'Sign-up not found') {
    super(message);
    this.name = 'SignUpNotFound';
  }
}

export class NotOwner extends Error {
  constructor(message = 'You can only cancel your own sign-up') {
    super(message);
    this.name = 'NotOwner';
  }
}

export class InvalidEmail extends Error {
  constructor(message = 'Invalid e-mail') {
    super(message);
    this.name = 'InvalidEmail';
  }
}

export class WeakPassword extends Error {
  constructor(message = 'Password must be at least 8 characters and at most 72 bytes (about 36 Cyrillic letters)') {
    super(message);
    this.name = 'WeakPassword';
  }
}

export class EmailAlreadyExists extends Error {
  constructor(message = 'This e-mail already has an account') {
    super(message);
    this.name = 'EmailAlreadyExists';
  }
}

export class UnverifiedEmailTaken extends Error {
  constructor(message = 'Sign in with your password for this e-mail') {
    super(message);
    this.name = 'UnverifiedEmailTaken';
  }
}

export class GoogleAuthError extends Error {
  constructor(message = 'Sign-in with Google failed, please try again') {
    super(message);
    this.name = 'GoogleAuthError';
  }
}

export class InvalidEventInput extends Error {
  constructor(message = 'Please give a title, a place, a future date and a whole number of places of at least 1') {
    super(message);
    this.name = 'InvalidEventInput';
  }
}

export class NotClubOrganizer extends Error {
  constructor(message = 'Only an organizer of this club can do that') {
    super(message);
    this.name = 'NotClubOrganizer';
  }
}

export class CapacityBelowSignUps extends Error {
  constructor(message = 'More members are already signed up than that') {
    super(message);
    this.name = 'CapacityBelowSignUps';
  }
}

export class OrganizerCannotSignUp extends Error {
  constructor(message = 'You organize this event') {
    super(message);
    this.name = 'OrganizerCannotSignUp';
  }
}

export class UserNotFound extends Error {
  constructor(message = 'No user with that e-mail') {
    super(message);
    this.name = 'UserNotFound';
  }
}

export class NotAdmin extends Error {
  constructor(message = 'Only an administrator can do that') {
    super(message);
    this.name = 'NotAdmin';
  }
}

export class InvalidClubInput extends Error {
  constructor(message = 'Please give a club name') {
    super(message);
    this.name = 'InvalidClubInput';
  }
}

export class ClubNameTaken extends Error {
  constructor(message = 'A club with that name already exists') {
    super(message);
    this.name = 'ClubNameTaken';
  }
}

export class ClubNotFound extends Error {
  constructor(message = 'Club not found') {
    super(message);
    this.name = 'ClubNotFound';
  }
}

export class AlreadyOrganizer extends Error {
  constructor(message = 'User is already an organizer of this club') {
    super(message);
    this.name = 'AlreadyOrganizer';
  }
}

export class OrganizerNotFound extends Error {
  constructor(message = 'Organizer not found') {
    super(message);
    this.name = 'OrganizerNotFound';
  }
}

export class InvalidJoinCode extends Error {
  constructor(message = 'No club has that join code') {
    super(message);
    this.name = 'InvalidJoinCode';
  }
}

export class AlreadyMember extends Error {
  constructor(message = 'You are already a member of this club') {
    super(message);
    this.name = 'AlreadyMember';
  }
}

export class NotClubMember extends Error {
  constructor(message = 'Join the club to sign up for its events') {
    super(message);
    this.name = 'NotClubMember';
  }
}
