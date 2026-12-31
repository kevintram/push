import UIKit

/// Who is signed in, and their data.
@MainActor
protocol Account: AnyObject, Observable {
	var status: AccountStatus { get }
	var connection: Connection { get }
	var emailAddress: String? { get }

	func makeSignInScreen() -> UIViewController
	/// Throws if the user is still signed in afterwards.
	func signOut() async throws
	/// Deletes the user's data and account, and signs out.
	func delete() async throws
}

enum AccountStatus {
	/// Finding out, or connecting to a signed-in user's data.
	case loading
	case signedOut
	case signedIn(any Backend)
}
