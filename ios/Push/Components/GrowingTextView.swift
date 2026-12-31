import UIKit

/// Text that can be edited where it stands and is as tall as it needs to be.
final class GrowingTextView: UITextView, UITextViewDelegate {
	var onChange: ((String) -> Void)?
	/// Called for the Return key. Return false to keep it from adding a line.
	var onReturn: (() -> Bool)?
	var onBeginEditing: (() -> Void)?
	var onEndEditing: (() -> Void)?

	/// Text taller than this scrolls.
	var maximumHeight = CGFloat.infinity {
		didSet {
			guard maximumHeight != oldValue else { return }
			invalidateIntrinsicContentSize()
			setNeedsLayout()
		}
	}

	private let placeholder: UILabel

	init(placeholder text: String, font: UIFont, color: UIColor = .textPrimary) {
		placeholder = UILabel(text, font: font, color: .faint)
		super.init(frame: .zero, textContainer: nil)
		self.font = font
		textColor = color
		tintColor = .brand
		backgroundColor = .clear
		adjustsFontForContentSizeCategory = true
		isScrollEnabled = false
		textContainerInset = .zero
		textContainer.lineFragmentPadding = 0
		delegate = self

		placeholder.isAccessibilityElement = false
		accessibilityLabel = text
		addSubview(placeholder)
		setContentCompressionResistancePriority(.required, for: .vertical)
		setContentHuggingPriority(.required, for: .vertical)
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	var placeholderText: String? {
		get { placeholder.text }
		set { placeholder.text = newValue }
	}

	var placeholderColor: UIColor {
		get { placeholder.textColor }
		set { placeholder.textColor = newValue }
	}

	/// Whether tapping the text edits it. Taps go through it otherwise.
	var allowsEditing: Bool {
		get { isEditable }
		set {
			isUserInteractionEnabled = newValue
			isEditable = newValue
			isSelectable = newValue
		}
	}

	/// Shows other text, keeping the cursor where it is if nothing changed.
	func show(_ text: String) {
		if self.text != text { self.text = text }
		placeholder.isHidden = !text.isEmpty
	}

	private var needsToScroll: Bool {
		sizeThatFits(CGSize(width: bounds.width, height: .infinity)).height > maximumHeight
	}

	override var intrinsicContentSize: CGSize {
		guard maximumHeight.isFinite, needsToScroll else { return super.intrinsicContentSize }
		return CGSize(width: UIView.noIntrinsicMetric, height: maximumHeight)
	}

	override func layoutSubviews() {
		if maximumHeight.isFinite, isScrollEnabled != needsToScroll {
			isScrollEnabled = needsToScroll
			invalidateIntrinsicContentSize()
		}
		super.layoutSubviews()
		let width = bounds.width - textContainerInset.left - textContainerInset.right
		let size = placeholder.sizeThatFits(CGSize(width: width, height: .infinity))
		placeholder.frame = CGRect(
			x: textContainerInset.left, y: textContainerInset.top, width: width,
			height: size.height)
	}

	/// Puts the cursor where the user tapped.
	func placeCursor(at point: CGPoint) {
		guard let position = closestPosition(to: point) else { return }
		selectedTextRange = textRange(from: position, to: position)
	}

	func textViewDidChange(_ textView: UITextView) {
		placeholder.isHidden = !text.isEmpty
		invalidateIntrinsicContentSize()
		onChange?(text)
	}

	func textView(
		_ textView: UITextView, shouldChangeTextIn range: NSRange, replacementText text: String
	) -> Bool {
		text != "\n" || onReturn?() ?? true
	}

	func textViewDidBeginEditing(_ textView: UITextView) { onBeginEditing?() }

	func textViewDidEndEditing(_ textView: UITextView) { onEndEditing?() }
}
