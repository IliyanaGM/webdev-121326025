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
  constructor(message = 'Password must be at least 8 characters') {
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

export class InvalidState extends Error {
  constructor(message = 'Sign-in with Google failed, please try again') {
    super(message);
    this.name = 'InvalidState';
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
