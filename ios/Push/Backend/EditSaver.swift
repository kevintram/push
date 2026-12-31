import UIKit

/// Saves what the user types or picks: a second after they pause, when they
/// finish, and when they leave the app. What couldn't be saved is kept, and
/// saved once the app is back online or the user tries again.
@MainActor
final class EditSaver<Value: Equatable & Sendable> {
	private(set) var value: Value
	private var saved: Value
	/// What was saved before `saved`, which the backend's updates may still show.
	private var replaced: Value?

	// Not the session, which keeps the savers of its cards.
	private let connection: Connection
	private let messages: MessageCenter
	private let pause: Duration
	private let save: (Value) async throws -> Void
	private var countdown: Task<Void, Never>?
	private var reconnection: Task<Void, Never>?
	private var saving: Task<Void, Never>?
	private var isDiscarded = false
	private var background: (any NSObjectProtocol)?

	init(
		_ value: Value, session: Session, pause: Duration = .seconds(1),
		save: @escaping (Value) async throws -> Void
	) {
		self.value = value
		saved = value
		connection = session.connection
		messages = session.messages
		self.pause = pause
		self.save = save
		background = NotificationCenter.default.addObserver(
			forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main
		) { [weak self] _ in
			MainActor.assumeIsolated { self?.saveInBackground() }
		}
	}

	isolated deinit {
		countdown?.cancel()
		if let background { NotificationCenter.default.removeObserver(background) }
	}

	var isUnsaved: Bool { value != saved }

	func edit(_ value: Value) {
		self.value = value
		countdown?.cancel()
		countdown = Task { [pause] in
			try? await Task.sleep(for: pause)
			if !Task.isCancelled { await saveChanges() }
		}
	}

	/// Saves something the user picked, rather than typed.
	func pick(_ value: Value) {
		edit(value)
		saveNow()
	}

	func saveNow() {
		countdown?.cancel()
		Task { await saveChanges() }
	}

	/// Forgets unsaved text, for something that was deleted.
	func discard() {
		countdown?.cancel()
		isDiscarded = true
		value = saved
	}

	/// What to show, given what the backend last sent.
	func value(given latest: Value) -> Value {
		if isUnsaved || saving != nil { return value }
		if latest == replaced { return value }
		// The backend caught up, or the text was changed somewhere else.
		replaced = nil
		if latest != saved {
			saved = latest
			value = latest
		}
		return latest
	}

	/// Returns once the newest text is saved, or can't be.
	func saveChanges() async {
		if saving == nil {
			guard isUnsaved else { return }
			saving = Task {
				await saveUntilDone()
				saving = nil
			}
		}
		await saving?.value
	}

	private func saveUntilDone() async {
		// More may be typed while a save is on its way.
		while isUnsaved, !isDiscarded {
			guard connection.isOnline else { return saveOnceOnline() }
			let sent = value
			do {
				try await save(sent)
				replaced = saved
				saved = sent
			} catch {
				if isDiscarded { return }
				var message = Message.couldNotSave
				message.text = "Couldn’t save."
				message.button = .init(title: "Try again") { self.saveNow() }
				messages.show(message)
				return
			}
		}
	}

	private func saveOnceOnline() {
		guard reconnection == nil else { return }
		messages.show(.offline("This will save once you’re back online."))
		reconnection = Task {
			await connection.waitUntilOnline()
			reconnection = nil
			await saveChanges()
		}
	}

	private func saveInBackground() {
		guard isUnsaved || saving != nil else { return }
		countdown?.cancel()
		var time = UIBackgroundTaskIdentifier.invalid
		let end = { @MainActor @Sendable in
			UIApplication.shared.endBackgroundTask(time)
			time = .invalid
		}
		// Without a connection, saving can take longer than iOS allows. It
		// quits apps that don't end this in time.
		time = UIApplication.shared.beginBackgroundTask(expirationHandler: end)
		Task {
			await saveChanges()
			end()
		}
	}
}

/// What a card asks and answers.
struct CardText: Equatable, Sendable {
	var prompt: String
	var answer: String

	var isBlank: Bool { prompt.nonBlank == nil && answer.nonBlank == nil }
}
