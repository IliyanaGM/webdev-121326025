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
