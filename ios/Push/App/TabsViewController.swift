import UIKit

/// The signed-in app: Study, Collections and Search.
final class TabsViewController: UITabBarController, UINavigationControllerDelegate {
	private let session: Session

	init(session: Session) {
		self.session = session
		super.init(nibName: nil, bundle: nil)
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func viewDidLoad() {
		super.viewDidLoad()
		view.tintColor = .brandText
		session.messages.tabs = self

		tabs = [
			makeTab("Study", .study) { QueuesViewController(session: $0) },
			makeTab("Collections", .collections) { CollectionsViewController(session: $0) },
			makeTab("Search", .search) { SearchViewController(session: $0) },
		]
		delegate = self
	}

	private func makeTab(
		_ title: String, _ icon: Icon, _ makeScreen: @escaping (Session) -> UIViewController
	) -> UITab {
		UITab(title: title, image: icon.image, identifier: title) { [session, weak self] _ in
			let navigation = UINavigationController(rootViewController: makeScreen(session))
			navigation.navigationBar.prefersLargeTitles = true
			navigation.delegate = self
			return navigation
		}
	}

	func showStudy() {
		dismiss(animated: true)
		selectedTab = tabs.first
	}

	func navigationController(
		_ navigation: UINavigationController, willShow screen: UIViewController, animated: Bool
	) {
		session.messages.screenChanged()
	}

	func navigationController(
		_ navigation: UINavigationController, didShow screen: UIViewController, animated: Bool
	) {
		session.messages.screenChanged()
	}
}

extension TabsViewController: UITabBarControllerDelegate {
	func tabBarController(
		_ tabBarController: UITabBarController, didSelectTab selectedTab: UITab,
		previousTab: UITab?
	) {
		session.messages.screenChanged()
	}
}
